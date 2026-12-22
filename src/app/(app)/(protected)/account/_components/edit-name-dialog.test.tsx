import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@/test/utils";
import userEvent from "@testing-library/user-event";
import { EditNameDialog } from "./edit-name-dialog";

const mockMutate = vi.fn();
const mockUpdateName = {
  mutate: mockMutate,
  isPending: false,
  error: null,
};

vi.mock("@/trpc/react", () => ({
  api: {
    user: {
      updateName: {
        useMutation: vi.fn(() => mockUpdateName),
      },
    },
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("EditNameDialog", () => {
  const defaultProps = {
    currentName: "John Doe",
    onSuccess: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the trigger button", () => {
    render(<EditNameDialog {...defaultProps} />);
    expect(screen.getByRole("button", { name: "Sửa tên" })).toBeInTheDocument();
  });

  it("opens dialog when trigger button is clicked", async () => {
    const user = userEvent.setup();
    render(<EditNameDialog {...defaultProps} />);

    await user.click(screen.getByRole("button", { name: "Sửa tên" }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Sửa tên" }),
    ).toBeInTheDocument();
  });

  it("pre-fills the form with current name", async () => {
    const user = userEvent.setup();
    render(<EditNameDialog {...defaultProps} />);

    await user.click(screen.getByRole("button", { name: "Sửa tên" }));

    const nameInput = screen.getByRole("textbox", { name: "Tên" });
    expect(nameInput).toHaveValue("John Doe");
  });

  it("submits the form with updated name", async () => {
    const user = userEvent.setup();
    render(<EditNameDialog {...defaultProps} />);

    await user.click(screen.getByRole("button", { name: "Sửa tên" }));

    const nameInput = screen.getByRole("textbox", { name: "Tên" });
    await user.clear(nameInput);
    await user.type(nameInput, "Jane Smith");

    await user.click(screen.getByRole("button", { name: "Lưu" }));

    expect(mockMutate).toHaveBeenCalledWith({ name: "Jane Smith" });
  });

  it("shows validation error for names that are too short", async () => {
    const user = userEvent.setup();
    render(<EditNameDialog {...defaultProps} />);

    await user.click(screen.getByRole("button", { name: "Sửa tên" }));

    const nameInput = screen.getByRole("textbox", { name: "Tên" });
    await user.clear(nameInput);
    await user.type(nameInput, "A");

    await user.click(screen.getByRole("button", { name: "Lưu" }));

    await waitFor(() => {
      expect(
        screen.getByText("Tên phải có ít nhất 2 ký tự."),
      ).toBeInTheDocument();
    });

    expect(mockMutate).not.toHaveBeenCalled();
  });

  it("closes dialog when cancel button is clicked", async () => {
    const user = userEvent.setup();
    render(<EditNameDialog {...defaultProps} />);

    await user.click(screen.getByRole("button", { name: "Sửa tên" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Hủy" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("shows loading state when mutation is pending", async () => {
    mockUpdateName.isPending = true;
    const user = userEvent.setup();
    render(<EditNameDialog {...defaultProps} />);

    await user.click(screen.getByRole("button", { name: "Sửa tên" }));

    const saveButton = screen.getByRole("button", { name: "Lưu" });
    expect(saveButton).toBeDisabled();
  });

  it("calls onSuccess callback when mutation succeeds", async () => {
    const onSuccessMock = vi.fn();
    const user = userEvent.setup();

    render(<EditNameDialog currentName="John Doe" onSuccess={onSuccessMock} />);

    await user.click(screen.getByRole("button", { name: "Sửa tên" }));

    const nameInput = screen.getByRole("textbox", { name: "Tên" });
    await user.clear(nameInput);
    await user.type(nameInput, "Updated Name");

    await user.click(screen.getByRole("button", { name: "Lưu" }));

    const { api } = await import("@/trpc/react");
    const mockUseMutation = vi.mocked(api.user.updateName.useMutation);
    const mutationOptions = mockUseMutation.mock.calls[0]?.[0];

    if (mutationOptions?.onSuccess) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (mutationOptions.onSuccess as any)(
        {
          name: "Updated Name",
          id: "test-id",
          email: "test@example.com",
          emailVerified: null,
          image: null,
          password: null,
          reset_password_token: null,
          reset_password_expires: null,
        },
        { name: "Updated Name" },
        {},
        undefined,
      );
    }

    expect(onSuccessMock).toHaveBeenCalled();
  });
});
