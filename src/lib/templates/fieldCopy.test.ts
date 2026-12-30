import { describe, expect, it } from "vitest";
import { addPhotoPlaceholder, requiredError } from "./fieldCopy";

describe("fieldCopy", () => {
  it("writes the photo placeholder with its article", () => {
    expect(addPhotoPlaceholder("Photo")).toBe("Add a photo");
    expect(addPhotoPlaceholder("Image")).toBe("Add an image");
    expect(addPhotoPlaceholder("Product image")).toBe("Add a product image");
    expect(addPhotoPlaceholder("CEO headshot")).toBe("Add a CEO headshot");
  });

  it("adds no article to a label that says whose it is", () => {
    expect(addPhotoPlaceholder("Your logo")).toBe("Add your logo");
    expect(addPhotoPlaceholder("The team photo")).toBe("Add the team photo");
    // Only as a word of its own.
    expect(addPhotoPlaceholder("Animal photo")).toBe("Add an animal photo");
    expect(addPhotoPlaceholder("Theme image")).toBe("Add a theme image");
  });

  it("names the field a required error is about", () => {
    expect(requiredError({ label: "Headline", type: "text" })).toBe("Fill in the headline.");
    expect(requiredError({ label: "Photo", type: "image" })).toBe("Add a photo.");
    expect(requiredError({ label: "Your name", type: "text" })).toBe("Fill in your name.");
    expect(requiredError({ label: "Theme", type: "text" })).toBe("Fill in the theme.");
  });
});
