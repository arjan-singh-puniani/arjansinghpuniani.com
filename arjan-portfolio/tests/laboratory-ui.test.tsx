import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import Laboratory from "@/app/modern-preventive-medicine/Laboratory";
import { Assessments, CaseLibrary } from "@/app/modern-preventive-medicine/Practice";
import { cases } from "@/lib/preventive-medicine/cases";
import { forms } from "@/lib/preventive-medicine/assessment";
import { labs } from "@/lib/preventive-medicine/curriculum";
import { trials } from "@/lib/preventive-medicine/evidence";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

it("restores known progress, saves once, moves focus forward and resets", async () => {
  const key = "modern-preventive-medicine:completed:v1";
  localStorage.setItem(key, JSON.stringify([labs[0].id, labs[0].id, "unknown"]));
  render(<Laboratory />);
  expect(screen.getByText("Lab complete")).toBeDisabled();
  fireEvent.click(screen.getByText("Next lab"));
  await waitFor(() => expect(screen.getByRole("heading", { name: labs[1].name })).toHaveFocus());
  fireEvent.click(screen.getByText("Mark lab complete"));
  expect(JSON.parse(localStorage.getItem(key)!)).toEqual([labs[0].id, labs[1].id]);
  fireEvent.click(screen.getByText("Reset lab progress"));
  expect(localStorage.getItem(key)).toBe("[]");
  expect(screen.getByText("Mark lab complete")).toBeEnabled();
});

it("warns immediately when progress cannot be read", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("denied"); });
  render(<Laboratory />);
  expect(screen.getByText(/Browser storage is unavailable/)).toBeVisible();
  expect(screen.queryByText(/progress is saved on this browser/i)).toBeNull();
});

it("continues in memory with corrupt progress and unavailable storage", () => {
  localStorage.setItem("modern-preventive-medicine:completed:v1", "{");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied"); });
  render(<Laboratory />);
  fireEvent.click(screen.getByText("Mark lab complete"));
  expect(screen.getByText(/Browser storage is unavailable/)).toBeVisible();
  expect(screen.queryByText(/progress is saved on this browser/i)).toBeNull();
  expect(screen.getByText("Lab complete")).toBeDisabled();
});

it("switches lessons, expands the figure, explores the trials and resets elapsed time", () => {
  render(<Laboratory />);
  const choices = within(screen.getByRole("group", { name: "Choose a laboratory" })).getAllByRole("button");
  fireEvent.click(screen.getByText("Enlarge figure"));
  expect(screen.getByRole("region", { name: "Scrollable figure" })).toHaveAttribute("tabindex", "0");
  fireEvent.click(screen.getByText("Fit figure to screen"));
  labs.forEach((lab, i) => {
    fireEvent.click(choices[i]);
    expect(choices[i]).toHaveAttribute("aria-pressed", "true");
    const active = within(document.getElementById("active-lab")!);
    if (lab.id === "trials") {
      for (const trial of trials) {
        fireEvent.click(active.getByRole("button", { name: trial.label }));
        expect(active.getByText(trial.question)).toBeVisible();
      }
    } else {
      for (const lesson of lab.lessons) {
        fireEvent.click(active.getByRole("button", { name: lesson.label }));
        expect(active.getByText(lesson.text)).toBeVisible();
      }
    }
    if (lab.id === "beta-cell") {
      fireEvent.click(active.getByText("Compare elimination half-lives"));
      fireEvent.change(active.getByRole("slider"), { target: { value: 0 } });
      expect(active.getAllByText("100.0% remaining")).toHaveLength(2);
    }
  });
});

it("requires supported choices before advancing and clears answers on restart", async () => {
  render(<CaseLibrary />);
  fireEvent.change(screen.getByRole("combobox"), { target: { value: 1 } });
  const [first, second] = cases[1].decisions;
  fireEvent.click(screen.getByLabelText(first.choices.find(c => !c.correct)!.text));
  expect(screen.getByRole("status")).toHaveTextContent("Reconsider");
  expect(screen.queryByText("Next decision")).toBeNull();
  fireEvent.click(screen.getByLabelText(first.choices.find(c => c.correct)!.text));
  fireEvent.click(screen.getByText("Next decision"));
  await waitFor(() => expect(document.querySelector("legend")).toHaveFocus());
  fireEvent.click(screen.getByLabelText(second.choices.find(c => c.correct)!.text));
  fireEvent.click(screen.getByText("Complete case"));
  expect(screen.getByRole("status")).toHaveTextContent("Case complete");
  fireEvent.click(screen.getByText("Restart case"));
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  expect(screen.queryByRole("radio", { checked: true })).toBeNull();
  await waitFor(() => expect(document.querySelector("legend")).toHaveFocus());
});

it("grades a mixed assessment, announces the result and clears all answers", async () => {
  render(<Assessments />);
  fireEvent.click(screen.getByText("Open assessment forms"));
  fireEvent.change(screen.getByRole("combobox"), { target: { value: 1 } });
  const groups = document.querySelectorAll("fieldset");
  forms[1].items.forEach((item, i) => {
    const index = i === 0 ? (item.answer + 1) % item.choices.length : item.answer;
    fireEvent.click(within(groups[i]).getAllByRole("radio")[index]);
  });
  fireEvent.click(screen.getByText("Submit assessment"));
  await waitFor(() => expect(screen.getByRole("status")).toHaveFocus());
  expect(screen.getByRole("status")).toHaveTextContent("7 of 8 correct");
  expect(screen.getAllByText("Review this answer")).toHaveLength(1);
  fireEvent.click(screen.getByText("Restart assessment"));
  expect(screen.queryByRole("radio", { checked: true })).toBeNull();
  await waitFor(() => expect(document.querySelector("legend")).toHaveFocus());
});
