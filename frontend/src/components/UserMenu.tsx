import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, LogOut, User as UserIcon } from "lucide-react";

interface UserMenuProps {
  userName?: string;
  onLogout?: () => void;
}

function getInitials(name?: string): string {
  if (!name) {
    return "IF";
  }
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return "IF";
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function UserMenu({ userName, onLogout }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent): void => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("mousedown", handlePointerDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="menu"
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card py-1.5 pr-3 pl-1.5 text-sm font-medium text-foreground hover:bg-elevated"
      >
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-elevated text-xs font-bold text-primary-strong"
        >
          {getInitials(userName)}
        </span>
        <span className="hidden max-w-36 truncate sm:inline">
          {userName ?? "Mon espace"}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-muted-foreground transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-border bg-card p-1.5 shadow-md"
        >
          {userName && (
            <div className="border-b border-border px-3 py-2">
              <p className="truncate text-xs font-semibold text-foreground">
                {userName}
              </p>
              <p className="text-xs text-muted-foreground">Compte entreprise</p>
            </div>
          )}

          <Link
            to="/profile"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="mt-1 flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-foreground hover:bg-elevated"
          >
            <UserIcon
              className="h-4 w-4 text-primary-strong"
              aria-hidden="true"
            />
            <span>Profil entreprise</span>
          </Link>

          {onLogout && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium text-destructive hover:bg-elevated"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Déconnexion</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
