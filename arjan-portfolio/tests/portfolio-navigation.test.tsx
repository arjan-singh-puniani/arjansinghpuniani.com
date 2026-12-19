import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MobileNav } from "@/components/MobileNav";
import { CuratedProjectFilter } from "@/components/CuratedProjectFilter";

afterEach(() => {
  vi.unstubAllGlobals();
  history.replaceState(null, "", "/");
});

function setupMenu() {
  const wide = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", () => wide);
  render(<><MobileNav /><main id="main" tabIndex={-1} /></>);
  const menu = screen.getByRole("button");
  fireEvent.click(menu);
  return {menu, wide};
}

it("handles Escape, outside pointers, focus exit and breakpoint changes", () => {
  const { menu, wide } = setupMenu();
  const work = screen.getByRole("link", {name: "Work"});
  expect(work).toHaveFocus();
  fireEvent.keyDown(work, { key: "Escape" });
  expect(menu).toHaveFocus();
  fireEvent.click(menu);
  fireEvent.pointerDown(screen.getByRole("main"));
  expect(menu).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(menu);
  act(() => screen.getByRole("main").focus());
  expect(menu).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(menu);
  wide.matches = true;
  act(() => { wide.dispatchEvent(new Event("change")); });
  expect(menu).toHaveAttribute("aria-expanded", "false");
});

it("only hands forward tabbing at the end of the menu to the main landmark", () => {
  const {menu} = setupMenu();
  const last = screen.getByRole("link", { name: "Contact" });
  fireEvent.keyDown(last, { key: "Tab", shiftKey: true });
  expect(menu).toHaveAttribute("aria-expanded", "true");
  fireEvent.keyDown(last, { key: "Tab" });
  expect(screen.getByRole("main")).toHaveFocus();
  expect(menu).toHaveAttribute("aria-expanded", "false");
});

it("restores shared categories and preserves other URL fields", () => {
  history.replaceState(null, "", "/work?category=clinical-research&ref=cv#top");
  render(<CuratedProjectFilter />);
  expect(screen.getByRole("button", {name:"Clinical Research"})).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", {name:"All"}));
  expect(location.search + location.hash).toBe("?ref=cv#top");
  history.replaceState(null, "", "/work?category=education");
  fireEvent.popState(window);
  expect(screen.getByRole("button", {name:"Education"})).toHaveAttribute("aria-pressed", "true");
});
