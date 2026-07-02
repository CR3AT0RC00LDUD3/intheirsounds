import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Lock, Music } from "lucide-react";
import { useLocation } from "wouter";
import { useAdminLogin, useAdminMe } from "@workspace/api-client-react";
import AnimatedBackground from "@/components/animated-background";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

export default function AdminLoginPage() {
  const [password, setPassword] = useState("");
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const { data: session } = useAdminMe();
  const login = useAdminLogin();

  /* redirect if already authenticated */
  useEffect(() => {
    if (session?.authenticated) {
      navigate("/admin");
    }
  }, [session, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    login.mutate({ data: { password } }, {
      onSuccess: (result) => {
        if (result.success) {
          navigate("/admin");
        }
      },
      onError: () => {
        toast({ title: "Invalid password", variant: "destructive" });
        setPassword("");
      },
    });
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <AnimatedBackground />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="glass-card rounded-2xl p-8 w-full max-w-sm"
        data-testid="admin-login-form"
      >
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6 text-primary" />
          </div>
          <h1 className="text-2xl font-serif font-bold">Admin Access</h1>
          <p className="text-muted-foreground text-sm mt-1">Enter your password to continue</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Input
              type="password"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="bg-white/5 border-white/10 text-center tracking-widest"
              autoFocus
              data-testid="input-admin-password"
            />
          </div>
          <Button
            type="submit"
            className="w-full"
            disabled={login.isPending || !password}
            data-testid="btn-admin-login"
          >
            {login.isPending ? "Verifying..." : "Enter Dashboard"}
          </Button>
        </form>

        <button
          onClick={() => navigate("/")}
          className="flex items-center justify-center gap-1.5 w-full mt-6 text-xs text-muted-foreground hover:text-foreground transition-colors"
          data-testid="link-back-to-home"
        >
          <Music className="w-3.5 h-3.5" />
          Back to Library
        </button>
      </motion.div>
    </div>
  );
}
