import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

import { NavBar } from "./NavBar";

describe("NavBar", () => {
  it("renders the brand and both page links", () => {
    render(<NavBar susFormUrl="" />);
    expect(screen.getByText("♻ Smart Bin")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Bin" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Statistik" })).toHaveAttribute("href", "/statistik");
  });

  it("omits the questionnaire link when the URL is empty or blank", () => {
    const { rerender } = render(<NavBar susFormUrl="" />);
    expect(screen.queryByRole("link", { name: "Isi Kuesioner" })).toBeNull();
    rerender(<NavBar susFormUrl="   " />);
    expect(screen.queryByRole("link", { name: "Isi Kuesioner" })).toBeNull();
  });

  it("renders a safe new-tab questionnaire link when the URL is set", () => {
    render(<NavBar susFormUrl=" https://forms.example/sus " />);
    const link = screen.getByRole("link", { name: "Isi Kuesioner" });
    expect(link).toHaveAttribute("href", "https://forms.example/sus");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("marks only the active page link with aria-current", () => {
    pathname = "/statistik";
    render(<NavBar susFormUrl="" />);
    expect(screen.getByRole("link", { name: "Statistik" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Bin" })).not.toHaveAttribute("aria-current");
    pathname = "/";
  });
});
