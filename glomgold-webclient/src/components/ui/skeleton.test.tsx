import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";

import { Skeleton } from "./skeleton";

describe("Skeleton", () => {
  it("renders a placeholder div with slot", () => {
    const { container } = render(<Skeleton />);

    const skeleton = container.firstElementChild;
    expect(skeleton?.tagName).toBe("DIV");
    expect(skeleton).toHaveAttribute("data-slot", "skeleton");
  });

  it("merges custom className and forwards props", () => {
    const { container } = render(<Skeleton className="custom-skeleton" data-testid="skel" />);

    const skeleton = container.firstElementChild;
    expect(skeleton).toHaveAttribute("data-testid", "skel");
    expect(skeleton).toHaveClass("custom-skeleton");
  });
});
