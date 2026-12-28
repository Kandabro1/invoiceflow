import { describe, expect, it } from "vitest";
import {
  calculateDocumentPreview,
  calculateLinePreview,
} from "./documentTotals";

describe("documentTotals (decimal.js ROUND_HALF_UP)", () => {
  it("retrouve 119250.00 TTC pour 2 x 50000.00 à 19.25 %", () => {
    const result = calculateLinePreview({
      quantity: "2",
      unitPriceHt: "50000.00",
      ratePercent: "19.25",
    });

    expect(result).toEqual({
      totalHt: "100000.00",
      totalVat: "19250.00",
      totalTtc: "119250.00",
    });
  });

  it("retrouve 11924.99 TTC pour 3 x 3333.33 à 19.25 %", () => {
    const result = calculateLinePreview({
      quantity: "3",
      unitPriceHt: "3333.33",
      ratePercent: "19.25",
    });

    expect(result).toEqual({
      totalHt: "9999.99",
      totalVat: "1925.00",
      totalTtc: "11924.99",
    });
  });

  it("additionne les montants de lignes déjà arrondis", () => {
    const totals = calculateDocumentPreview([
      { quantity: "2", unitPriceHt: "50000.00", ratePercent: "19.25" },
      { quantity: "3", unitPriceHt: "3333.33", ratePercent: "19.25" },
    ]);

    expect(totals).toEqual({
      totalHt: "109999.99",
      totalVat: "21175.00",
      totalTtc: "131174.99",
    });
  });
});