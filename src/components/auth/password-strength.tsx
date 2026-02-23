"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";

interface PasswordStrengthProps {
  password: string;
}

type Strength = 0 | 1 | 2 | 3 | 4;

function calculateStrength(pw: string): Strength {
  if (pw.length === 0) return 0;

  let score = 0;
  if (pw.length >= 12) score++;
  if (pw.length >= 16) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^a-zA-Z0-9]/.test(pw)) score++;

  // Clamp to 1-4 (never show 0 once user types something)
  return Math.min(4, Math.max(1, score)) as Strength;
}

const strengthLabels: Record<Strength, string> = {
  0: "",
  1: "Weak",
  2: "Fair",
  3: "Good",
  4: "Strong",
};

const strengthColors: Record<Strength, string> = {
  0: "bg-muted",
  1: "bg-destructive",
  2: "bg-warning",
  3: "bg-primary",
  4: "bg-success",
};

export function PasswordStrength({ password }: PasswordStrengthProps) {
  const strength = useMemo(() => calculateStrength(password), [password]);

  if (password.length === 0) return null;

  return (
    <div className="mt-2 space-y-1">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((level) => (
          <div
            key={level}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors",
              level <= strength ? strengthColors[strength] : "bg-muted",
            )}
          />
        ))}
      </div>
      <p
        className={cn(
          "text-xs",
          strength <= 1 && "text-destructive",
          strength === 2 && "text-warning",
          strength >= 3 && "text-muted-foreground",
        )}
      >
        {strengthLabels[strength]}
      </p>
    </div>
  );
}
