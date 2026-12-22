import { describe, expect, it } from "vitest";
import { SHELF_CARD_WIDTH, cardWidth, cardsPerRow, libraryLayout } from "./libraryLayout";

describe("cardsPerRow", () => {
  it("fits as many 220 cards as the row holds, gap apart, up to four", () => {
    // Three cards and two gaps need 692; a fourth needs 928.
    expect(cardsPerRow(692, 16)).toBe(3);
    expect(cardsPerRow(691, 16)).toBe(2);
    expect(cardsPerRow(928, 16)).toBe(4);
    expect(cardsPerRow(2400, 16)).toBe(4);
  });

  it("takes a gutter off each side", () => {
    expect(cardsPerRow(460, 16)).toBe(2);
    expect(cardsPerRow(460, 16, 16)).toBe(1);
  });

  it("is at least one once the width is known, and zero before", () => {
    expect(cardsPerRow(200, 16)).toBe(1);
    expect(cardsPerRow(0, 16)).toBe(0);
    expect(cardsPerRow(Number.NaN, 16)).toBe(0);
  });
});

describe("cardWidth", () => {
  it("shares the row between the cards it holds", () => {
    // 1020 at 1440 with the sidebar open: four of 243.
    expect(cardWidth(1020, 16, 0, 4)).toBe(243);
    expect(cardWidth(860, 16, 0, 3)).toBe(276);
  });

  it("keeps the phone card where a row holds one", () => {
    expect(cardWidth(390, 16, 16, 1)).toBe(SHELF_CARD_WIDTH);
  });
});

describe("libraryLayout", () => {
  it("is one grid when every shelf fits in a row", () => {
    // The six starters: five shelves, the largest holding two.
    expect(libraryLayout([2, 1, 1, 1, 1], 3)).toBe("grid");
    expect(libraryLayout([3, 1], 3)).toBe("grid");
  });

  it("is shelves once any shelf overflows its row", () => {
    expect(libraryLayout([4, 1, 1], 3)).toBe("shelves");
    // The same library on a phone, where a row holds one card.
    expect(libraryLayout([2, 1, 1, 1, 1], 1)).toBe("shelves");
  });

  it("keeps the shelves until the width is known, and with no shelves at all", () => {
    expect(libraryLayout([1, 1], 0)).toBe("shelves");
    expect(libraryLayout([], 3)).toBe("shelves");
  });
});
