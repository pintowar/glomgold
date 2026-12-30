import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { Card, CardContent, CardHeader, CardTitle } from "./card";

describe("Card components", () => {
  it("renders card structure with data slots", () => {
    const { container } = render(
      <Card>
        <CardHeader>
          <CardTitle>Monthly summary</CardTitle>
        </CardHeader>
        <CardContent>Body text</CardContent>
      </Card>
    );

    expect(container.querySelector('[data-slot="card"]')).not.toBeNull();
    expect(container.querySelector('[data-slot="card-header"]')).not.toBeNull();
    expect(container.querySelector('[data-slot="card-title"]')).toHaveTextContent("Monthly summary");
    expect(container.querySelector('[data-slot="card-content"]')).toHaveTextContent("Body text");
  });

  it("merges custom classNames and forwards props on all parts", () => {
    render(
      <Card className="card-custom" data-testid="card">
        <CardHeader className="header-custom" data-testid="header">
          <CardTitle className="title-custom" data-testid="title">
            Title
          </CardTitle>
        </CardHeader>
        <CardContent className="content-custom" data-testid="content">
          Content
        </CardContent>
      </Card>
    );

    expect(screen.getByTestId("card")).toHaveClass("card-custom");
    expect(screen.getByTestId("header")).toHaveClass("header-custom");
    expect(screen.getByTestId("title")).toHaveClass("title-custom");
    expect(screen.getByTestId("content")).toHaveClass("content-custom");
  });
});
