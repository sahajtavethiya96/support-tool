"use client";

import { PlusIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ADMIN_ROLE, AGENT_ROLE } from "@/config/platform";

interface Props {
  passwordLoginEnabled: boolean;
}

export function AddUserDialog({ passwordLoginEnabled }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<string>(AGENT_ROLE);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleOpen() {
    setName("");
    setEmail("");
    setRole(AGENT_ROLE);
    setPassword("");
    setConfirmPassword("");
    setError(null);
    setOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          role,
          password,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const canSubmit =
    passwordLoginEnabled &&
    name.trim() &&
    email.trim() &&
    password.length >= 8 &&
    password === confirmPassword;

  return (
    <>
      <Button
        className="gap-1.5 bg-primary text-primary-foreground hover:bg-primary/90"
        onClick={handleOpen}
        size="sm"
      >
        <PlusIcon className="size-4" />
        Add User
      </Button>

      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent className="rounded-xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add User</DialogTitle>
            <DialogDescription>
              Create a new account and set their password directly — no email
              required.
            </DialogDescription>
          </DialogHeader>

          {passwordLoginEnabled ? (
            <form className="space-y-4 py-2" onSubmit={handleSubmit}>
              <div className="space-y-1.5">
                <Label htmlFor="add-user-name">Full name</Label>
                <Input
                  disabled={loading}
                  id="add-user-name"
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jane Smith"
                  required
                  value={name}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="add-user-email">Email address</Label>
                <Input
                  disabled={loading}
                  id="add-user-email"
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jane@example.com"
                  required
                  type="email"
                  value={email}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Role</Label>
                <div className="flex gap-2">
                  {[
                    { value: AGENT_ROLE, label: "Agent" },
                    { value: ADMIN_ROLE, label: "Admin" },
                  ].map((opt) => (
                    <button
                      className={`flex-1 py-2 text-sm font-medium rounded-md border transition-colors ${
                        role === opt.value
                          ? "bg-primary text-primary-foreground border-primary"
                          : "border-border text-muted-foreground hover:bg-accent/60"
                      }`}
                      key={opt.value}
                      onClick={() => setRole(opt.value)}
                      type="button"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="add-user-password">Password</Label>
                <Input
                  autoComplete="new-password"
                  disabled={loading}
                  id="add-user-password"
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  required
                  type="password"
                  value={password}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="add-user-password-confirm">
                  Confirm password
                </Label>
                <Input
                  autoComplete="new-password"
                  disabled={loading}
                  id="add-user-password-confirm"
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                  type="password"
                  value={confirmPassword}
                />
              </div>

              <p className="text-xs text-muted-foreground">
                They will not be notified — share the password with them
                yourself.
              </p>

              {error && <p className="text-sm text-destructive">{error}</p>}

              <DialogFooter className="pt-2">
                <Button
                  className="border-border text-foreground hover:bg-accent"
                  disabled={loading}
                  onClick={() => setOpen(false)}
                  type="button"
                  variant="outline"
                >
                  Cancel
                </Button>
                <Button
                  className="bg-primary text-primary-foreground hover:bg-primary/90"
                  disabled={loading || !canSubmit}
                  type="submit"
                >
                  {loading ? "Adding…" : "Add User"}
                </Button>
              </DialogFooter>
            </form>
          ) : (
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">
                Adding a user requires setting their password, but password
                sign-in is currently disabled. Enable it in{" "}
                <Link
                  className="font-medium text-foreground underline underline-offset-2"
                  href="/admin/appearance"
                >
                  Appearance settings
                </Link>{" "}
                to add users here.
              </p>
              <DialogFooter>
                <Button
                  className="border-border text-foreground hover:bg-accent"
                  onClick={() => setOpen(false)}
                  type="button"
                  variant="outline"
                >
                  Close
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
