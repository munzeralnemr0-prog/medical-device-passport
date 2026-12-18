import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DepartmentManagerDialog } from "@/components/department-manager-dialog";
import type { Device } from "@/lib/devices";
import { t } from "@/lib/strings";

const mocks = vi.hoisted(() => ({
  select: vi.fn(), eq: vi.fn(), remove: vi.fn(), from: vi.fn(),
  success: vi.fn(), error: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));

function open(devices: Device[] = []) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(["departments"], [{ id: "empty", name: "Test bölüm" }]);
  vi.spyOn(client, "invalidateQueries").mockResolvedValue();
  render(<QueryClientProvider client={client}><DepartmentManagerDialog open onOpenChange={() => {}} devices={devices} /></QueryClientProvider>);
}

describe("department deletion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.from.mockReturnValue({ delete: mocks.remove });
    mocks.remove.mockReturnValue({ eq: mocks.eq });
    mocks.eq.mockReturnValue({ select: mocks.select });
    mocks.select.mockResolvedValue({ data: [{ id: "empty" }], error: null });
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("deletes an empty department after confirmation", async () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: t.departments.deleteLabel("Test bölüm") }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith(t.departments.deleted));
    expect(window.confirm).toHaveBeenCalledWith(t.departments.deleteConfirm("Test bölüm"));
    expect(mocks.eq).toHaveBeenCalledWith("name", "Test bölüm");
  });

  it("does not delete when confirmation is cancelled", () => {
    vi.mocked(window.confirm).mockReturnValue(false);
    open();
    fireEvent.click(screen.getByRole("button", { name: t.departments.deleteLabel("Test bölüm") }));
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("allows deleting a department with devices after confirmation", async () => {
    open([{ id: "device", department: "Test bölüm" } as Device]);
    fireEvent.click(screen.getByRole("button", { name: t.departments.deleteLabel("Test bölüm") }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith(t.departments.deleted));
    expect(mocks.remove).toHaveBeenCalledOnce();
    expect(mocks.from).toHaveBeenCalledWith("departments");
    expect(mocks.from).not.toHaveBeenCalledWith("devices");
    expect(window.confirm).toHaveBeenCalledWith(t.departments.deleteConfirm("Test bölüm"));
  });

  it("does not report success when access rules prevent deletion", async () => {
    mocks.select.mockResolvedValue({ data: [], error: null });
    open();
    fireEvent.click(screen.getByRole("button", { name: t.departments.deleteLabel("Test bölüm") }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(t.common.error));
    expect(mocks.success).not.toHaveBeenCalled();
  });
});