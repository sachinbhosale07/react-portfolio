import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { Contact } from "./Portfolio";

const fill = () => {
  fireEvent.change(screen.getByLabelText("Your name"), {
    target: { value: "Portfolio test" },
  });
  fireEvent.change(screen.getByLabelText("Email address"), {
    target: { value: "test@example.com" },
  });
  fireEvent.change(screen.getByLabelText("A little about your project"), {
    target: { value: "A test of the contact form, without sending a message." },
  });
};
afterEach(() => {
  delete global.fetch;
});
test("pending submission prevents duplicate messages and confirms success only on a successful response", async () => {
  let finish;
  global.fetch = jest.fn(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  render(<Contact />);
  fill();
  const button = screen.getByRole("button", { name: /Send message/i });
  fireEvent.submit(button.closest("form"));
  expect(screen.getByRole("button", { name: /Sending/i })).toBeDisabled();
  fireEvent.submit(button.closest("form"));
  expect(fetch).toHaveBeenCalledTimes(1);
  finish({ ok: true });
  await screen.findByText(/Your message has been sent/);
  expect(screen.getByLabelText("Your name")).toHaveValue("");
});
test("server failure preserves the draft and offers a direct email fallback", async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: false });
  render(<Contact />);
  fill();
  fireEvent.submit(
    screen.getByRole("button", { name: /Send message/i }).closest("form"),
  );
  await screen.findByText(/The message couldn't be sent/);
  expect(screen.getByLabelText("Your name")).toHaveValue("Portfolio test");
  expect(
    screen.getByRole("link", { name: /email me directly/i }),
  ).toHaveAttribute("href", "mailto:sachin.work2424@gmail.com");
  expect(screen.getByRole("button", { name: /Send message/i })).toBeEnabled();
});
test("unmount aborts an in-flight request", async () => {
  global.fetch = jest.fn(() => new Promise(() => {}));
  const { unmount } = render(<Contact />);
  fill();
  fireEvent.submit(
    screen.getByRole("button", { name: /Send message/i }).closest("form"),
  );
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
  const signal = fetch.mock.calls[0][1].signal;
  unmount();
  expect(signal.aborted).toBe(true);
});
