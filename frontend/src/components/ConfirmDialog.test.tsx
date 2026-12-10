import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmDialog } from "./ConfirmDialog";

function DialogHarness({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Ouvrir la modale
      </button>
      <ConfirmDialog
        open={open}
        title="Archiver le client"
        description="Ce client n'apparaîtra plus dans les sélections actives."
        confirmLabel="Archiver"
        variant="destructive"
        onConfirm={() => {
          onConfirm();
          setOpen(false);
        }}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}

describe("ConfirmDialog", () => {
  it("place le focus sur Annuler à l'ouverture, ferme sur Échap et rend le focus au déclencheur", async () => {
    const user = userEvent.setup();
    render(<DialogHarness onConfirm={vi.fn()} />);

    const trigger = screen.getByRole("button", { name: "Ouvrir la modale" });
    await user.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Archiver le client" });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Annuler" })).toHaveFocus();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
