"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Loader2, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface LogoutButtonProps {
  variant?: "sidebar" | "icon";
  className?: string;
}

export function LogoutButton({
  variant = "sidebar",
  className,
}: LogoutButtonProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isPending, setIsPending] = useState(false);

  async function handleLogout() {
    setIsPending(true);
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });

      if (!response.ok) {
        toast.error("Çıkış yapılamadı. Lütfen tekrar deneyin.");
        setIsPending(false);
        return;
      }

      queryClient.clear();
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Sunucuya bağlanılamadı.");
      setIsPending(false);
    }
  }

  if (variant === "icon") {
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={handleLogout}
        disabled={isPending}
        aria-label="Çıkış Yap"
        title="Çıkış Yap"
        className={cn("text-muted-foreground hover:text-foreground", className)}
      >
        {isPending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <LogOut className="size-4" aria-hidden="true" />
        )}
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleLogout}
      disabled={isPending}
      className={cn(
        "w-full justify-start gap-2 border-border bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground",
        className,
      )}
    >
      {isPending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        <LogOut className="size-4" aria-hidden="true" />
      )}
      <span>{isPending ? "Çıkış yapılıyor..." : "Çıkış Yap"}</span>
    </Button>
  );
}
