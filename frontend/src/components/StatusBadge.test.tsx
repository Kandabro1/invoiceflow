import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatusBadge, type StatusValue } from "./StatusBadge";

const CASES: readonly [StatusValue, string][] = [
  ["BROUILLON", "Brouillon"],
  ["ENVOYEE", "Envoyée"],
  ["ACCEPTEE", "Acceptée"],
  ["REFUSEE", "Refusée"],
  ["NON_PAYEE", "Non payée"],
  ["PARTIELLEMENT_PAYEE", "Partiellement payée"],
  ["PAYEE", "Payée"],
  ["EN_RETARD", "En retard"],
];

describe("StatusBadge", () => {
  it.each(CASES)(
    "affiche le libellé %s avec une icône décorative",
    (status, expectedLabel) => {
      const { container } = render(<StatusBadge status={status} />);
      expect(screen.getByText(expectedLabel)).toBeInTheDocument();
      const icon = container.querySelector("svg");
      expect(icon).not.toBeNull();
      expect(icon).toHaveAttribute("aria-hidden", "true");
    },
  );
});
