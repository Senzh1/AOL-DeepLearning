import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClassPicker } from "./ClassPicker";

describe("ClassPicker", () => {
  it("renders all six classes in three groups", () => {
    render(<ClassPicker topKelas={["plastik", "kertas"]} onPick={vi.fn()} disabled={false} />);
    for (const k of ["plastik", "kertas", "logam", "kaca", "organik", "b3"]) {
      expect(screen.getByRole("button", { name: k })).toBeInTheDocument();
    }
    for (const g of ["Anorganik", "Organik", "B3"]) {
      expect(screen.getByRole("group", { name: g })).toBeInTheDocument();
    }
  });

  it("highlights the top two", () => {
    render(<ClassPicker topKelas={["plastik", "b3"]} onPick={vi.fn()} disabled={false} />);
    expect(screen.getByRole("button", { name: "plastik" })).toHaveAttribute("data-top", "true");
    expect(screen.getByRole("button", { name: "b3" })).toHaveAttribute("data-top", "true");
    expect(screen.getByRole("button", { name: "kaca" })).toHaveAttribute("data-top", "false");
  });

  it("calls onPick with the class", () => {
    const onPick = vi.fn();
    render(<ClassPicker topKelas={["plastik", "kertas"]} onPick={onPick} disabled={false} />);
    fireEvent.click(screen.getByRole("button", { name: "logam" }));
    expect(onPick).toHaveBeenCalledWith("logam");
  });

  it("disables all buttons when disabled", () => {
    render(<ClassPicker topKelas={["plastik", "kertas"]} onPick={vi.fn()} disabled />);
    for (const b of screen.getAllByRole("button")) expect(b).toBeDisabled();
  });
});
