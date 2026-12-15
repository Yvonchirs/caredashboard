"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { api, errorMessage, SESSION_COOKIE } from "./api";
import { MEALS, TRAVEL_CODE_FIELDS, type FormState, type User } from "./types";

const EMAIL_NOTE = (sent: boolean) =>
  sent
    ? "We emailed them a link to choose a password."
    : "No email was sent (email isn't set up or failed), so share the one-time password below.";

const text = (formData: FormData, key: string) =>
  String(formData.get(key) ?? "").trim();
const ids = (formData: FormData, key: string) =>
  formData.getAll(key).map(Number);

/** Carries over photo files with their matching captions (same position in both lists). */
function appendPhotosWithCaptions(source: FormData, target: FormData) {
  const captions = source.getAll("captions");
  source.getAll("photos").forEach((photo, index) => {
    if (photo instanceof File && photo.size > 0) {
      target.append("photos", photo);
      target.append("captions[]", String(captions[index] ?? "").trim());
    }
  });
}

export async function login(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  let result: { accessToken: string; user: User };
  try {
    result = await api("/auth/login", {
      method: "POST",
      auth: false,
      body: {
        email: text(formData, "email"),
        password: String(formData.get("password") ?? ""),
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }

  (await cookies()).set(SESSION_COOKIE, result.accessToken, {
    httpOnly: true,
    sameSite: "lax",
    // COOKIE_SECURE=false allows logins when production is served over plain HTTP.
    secure:
      process.env.NODE_ENV === "production" &&
      process.env.COOKIE_SECURE !== "false",
    path: "/",
    maxAge: 12 * 60 * 60,
  });

  const next = text(formData, "next");
  if (result.user.mustChangePassword) redirect("/account/password");
  redirect(
    next.startsWith("/") && !next.startsWith("//") ? next : "/workspace",
  );
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/");
}

export async function changePassword(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const newPassword = String(formData.get("newPassword") ?? "");
  if (newPassword !== formData.get("confirmPassword"))
    return { error: "The new passwords don't match." };
  try {
    await api("/auth/change-password", {
      method: "POST",
      body: {
        currentPassword: String(formData.get("currentPassword") ?? ""),
        newPassword,
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  redirect("/workspace");
}

export async function requestPasswordReset(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = text(formData, "email");
  try {
    await api("/auth/forgot-password", {
      method: "POST",
      auth: false,
      body: { email },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  return {
    success: `We've sent a reset link to ${email}. It works for 2 hours, so check your inbox (and spam folder).`,
  };
}

export async function resetPassword(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const newPassword = String(formData.get("newPassword") ?? "");
  if (newPassword !== formData.get("confirmPassword"))
    return { error: "The passwords don't match." };
  try {
    await api("/auth/reset-password", {
      method: "POST",
      auth: false,
      body: { token: text(formData, "token"), newPassword },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  redirect("/login?reset=1");
}

export async function createActivity(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const payload = new FormData();
  for (const key of [
    "title",
    "description",
    "date",
    "endDate",
    "startTime",
    "endTime",
    "location",
    "projectId",
  ]) {
    const value = text(formData, key);
    if (value) payload.set(key, value);
  }
  for (const id of ids(formData, "collaboratorIds"))
    payload.append("collaboratorIds[]", String(id));
  appendPhotosWithCaptions(formData, payload);

  try {
    await api("/activities", { method: "POST", body: payload });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/", "layout");
  redirect(`/workspace?date=${text(formData, "date")}&created=1`);
}

export async function updateActivity(
  id: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const body = {
    projectId: Number(text(formData, "projectId")),
    title: text(formData, "title"),
    description: text(formData, "description") || null,
    date: text(formData, "date"),
    endDate: text(formData, "endDate") || text(formData, "date"),
    startTime: text(formData, "startTime") || null,
    endTime: text(formData, "endTime") || null,
    location: text(formData, "location"),
    collaboratorIds: ids(formData, "collaboratorIds"),
  };
  try {
    await api(`/activities/${id}`, { method: "PATCH", body });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/", "layout");
  return { success: "Activity updated." };
}

export async function setActivityOutcome(
  id: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const outcome = text(formData, "outcome");
  if (outcome.length < 3)
    return { error: "Describe the outcome in at least a few words." };
  try {
    await api(`/activities/${id}/outcome`, {
      method: "PATCH",
      body: { outcome },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/", "layout");
  return { success: "Outcome recorded." };
}

export async function addActivityPhotos(
  id: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const payload = new FormData();
  appendPhotosWithCaptions(formData, payload);
  if (!payload.getAll("photos").length)
    return { error: "Select at least one photo." };

  try {
    await api(`/activities/${id}/photos`, { method: "POST", body: payload });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/", "layout");
  return { success: "Photos added." };
}

export async function updatePhotoCaption(
  activityId: number,
  photoId: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await api(`/activities/${activityId}/photos/${photoId}`, {
      method: "PATCH",
      body: { caption: text(formData, "caption") },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/", "layout");
  return { success: "Caption saved." };
}

export async function deletePhoto(
  activityId: number,
  photoId: number,
): Promise<FormState> {
  try {
    await api(`/activities/${activityId}/photos/${photoId}`, {
      method: "DELETE",
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/", "layout");
  return { success: "Photo deleted." };
}

export async function deleteActivity(id: number) {
  await api(`/activities/${id}`, { method: "DELETE" });
  revalidatePath("/", "layout");
}

function projectBody(formData: FormData) {
  return {
    name: text(formData, "name"),
    code: text(formData, "code"),
    location: text(formData, "location"),
    description: text(formData, "description"),
  };
}

export async function createProject(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await api("/projects", { method: "POST", body: projectBody(formData) });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/admin/projects");
  return { success: "Project created." };
}

export async function updateProject(
  id: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await api(`/projects/${id}`, {
      method: "PATCH",
      body: projectBody(formData),
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/admin/projects");
  return { success: "Project updated." };
}

export async function setProjectActive(id: number, isActive: boolean) {
  await api(`/projects/${id}`, { method: "PATCH", body: { isActive } });
  revalidatePath("/", "layout");
}

function userBody(formData: FormData) {
  return {
    name: text(formData, "name"),
    email: text(formData, "email"),
    jobTitle: text(formData, "jobTitle"),
    role: text(formData, "role"),
    projectIds: ids(formData, "projectIds"),
    canPostNotices: formData.get("canPostNotices") === "on",
    canSeeWorkStatus: formData.get("canSeeWorkStatus") === "on",
    isExpenseController: formData.get("isExpenseController") === "on",
    managerId: Number(text(formData, "managerId")) || null,
  };
}

export async function createUser(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    const { temporaryPassword, emailSent } = await api<{
      temporaryPassword: string;
      emailSent: boolean;
    }>("/users", {
      method: "POST",
      body: userBody(formData),
    });
    revalidatePath("/admin/users");
    return {
      success: `Account created for ${text(formData, "name")}. ${EMAIL_NOTE(emailSent)}`,
      secret: temporaryPassword,
    };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

export async function updateUser(
  id: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await api(`/users/${id}`, { method: "PATCH", body: userBody(formData) });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/admin/users");
  return { success: "User updated." };
}

export async function setUserActive(
  id: number,
  isActive: boolean,
): Promise<FormState> {
  try {
    await api(`/users/${id}`, { method: "PATCH", body: { isActive } });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/admin/users");
  return { success: isActive ? "User activated." : "User deactivated." };
}

export async function resetUserPassword(id: number): Promise<FormState> {
  try {
    const { temporaryPassword, emailSent } = await api<{
      temporaryPassword: string;
      emailSent: boolean;
    }>(`/users/${id}/reset-password`, { method: "POST" });
    revalidatePath("/admin/users");
    return {
      success: `Password reset. ${EMAIL_NOTE(emailSent)}`,
      secret: temporaryPassword,
    };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

export async function createNotice(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const kind = text(formData, "kind");
  try {
    await api("/notices", {
      method: "POST",
      body: {
        kind,
        title: text(formData, "title"),
        details: text(formData, "details") || undefined,
        date: text(formData, "date"),
        time: (kind === "deadline" && text(formData, "time")) || undefined,
        recurrence:
          (kind === "deadline" && text(formData, "recurrence")) || undefined,
        recurUntil:
          (kind === "deadline" &&
            text(formData, "recurrence") &&
            text(formData, "recurUntil")) ||
          undefined,
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/", "layout");
  return {
    success: kind === "deadline" ? "Deadline posted." : "Announcement posted.",
  };
}

export async function deleteNotice(id: number) {
  await api(`/notices/${id}`, { method: "DELETE" });
  revalidatePath("/", "layout");
}

export async function setWorkStatus(formData: FormData) {
  const date = text(formData, "date");
  const status = text(formData, "status");
  // Choosing the current status again clears it.
  if (text(formData, "current") === status) {
    await api(`/work-status/me?date=${encodeURIComponent(date)}`, {
      method: "DELETE",
    });
  } else {
    await api("/work-status/me", { method: "PUT", body: { date, status } });
  }
  revalidatePath("/");
}

const travelBody = (formData: FormData) => ({
  destination: text(formData, "destination"),
  purpose: text(formData, "purpose"),
  departureDate: text(formData, "departureDate"),
  departureTime: text(formData, "departureTime"),
  returnDate: text(formData, "returnDate"),
  returnTime: text(formData, "returnTime"),
  ...Object.fromEntries(
    TRAVEL_CODE_FIELDS.map(({ key }) => [
      key,
      text(formData, key) || undefined,
    ]),
  ),
  comments: text(formData, "comments") || undefined,
});

export async function createTravelRequest(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  let id: number;
  try {
    ({ id } = await api<{ id: number }>("/travel-requests", {
      method: "POST",
      body: travelBody(formData),
    }));
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/travel");
  redirect(`/travel/${id}?submitted=1`);
}

/** Edits a request the manager sent back and resubmits it. */
export async function updateTravelRequest(
  id: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await api(`/travel-requests/${id}`, {
      method: "PATCH",
      body: travelBody(formData),
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/travel", "layout");
  redirect(`/travel/${id}?submitted=1`);
}

const TRAVEL_DONE = {
  approve: "Request approved.",
  reject: "Request rejected.",
  "send-back": "Sent back to the traveller.",
};

export async function decideTravelRequest(
  id: number,
  decision: keyof typeof TRAVEL_DONE,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const comment = text(formData, "comment");
  if (decision === "send-back" && !comment)
    return { error: "Add a comment saying what to change." };
  try {
    await api(`/travel-requests/${id}/${decision}`, {
      method: "POST",
      body: { comment: comment || undefined },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/travel", "layout");
  return { success: TRAVEL_DONE[decision] };
}

export async function cancelTravelRequest(id: number): Promise<FormState> {
  try {
    await api(`/travel-requests/${id}/cancel`, { method: "POST" });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/travel", "layout");
  return { success: "Request cancelled." };
}

export async function recordTravelSignOff(
  id: number,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const coordinate = (name: string) => {
    const value = Number.parseFloat(text(formData, name));
    return Number.isFinite(value) ? value : undefined;
  };
  const kind = text(formData, "kind");
  try {
    await api(`/travel-requests/${id}/sign-offs`, {
      method: "POST",
      body: {
        kind,
        place: text(formData, "place"),
        date: text(formData, "date"),
        time: text(formData, "time"),
        authorityName: text(formData, "authorityName"),
        authorityPhone: text(formData, "authorityPhone"),
        signature: text(formData, "signature"),
        latitude: coordinate("latitude"),
        longitude: coordinate("longitude"),
        accuracy: coordinate("accuracy"),
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath(`/travel/${id}`);
  return {
    success: kind === "departure" ? "Departure recorded." : "Arrival recorded.",
  };
}

/** Nearest landmark or address for the sign-off form; null if the lookup fails. */
export async function lookupPlaceName(
  latitude: number,
  longitude: number,
): Promise<string | null> {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  try {
    const { name } = await api<{ name: string | null }>(
      `/travel-requests/places/name?latitude=${latitude}&longitude=${longitude}`,
    );
    return name;
  } catch {
    return null;
  }
}

export async function saveMealRates(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await api("/meal-rates", {
      method: "PUT",
      body: Object.fromEntries(
        MEALS.map(({ key }) => [key, Number(text(formData, key)) || 0]),
      ),
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/admin/expenses");
  return { success: "Meal rates saved." };
}

export async function assignFundManager(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const projectId = Number(text(formData, "projectId"));
  if (!projectId) return { error: "Choose a project code." };
  try {
    await api(`/fund-codes/${projectId}/manager`, {
      method: "PUT",
      body: { managerId: Number(text(formData, "managerId")) },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/admin/expenses");
  return { success: "Manager assigned." };
}

export async function removeFundManager(projectId: number): Promise<FormState> {
  try {
    await api(`/fund-codes/${projectId}/manager`, { method: "DELETE" });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/admin/expenses");
  return { success: "Manager removed." };
}

/** Meal tick boxes are named "<date>:<meal>". */
const mealDays = (dates: string[], formData: FormData) =>
  dates.map((date) => ({
    date,
    ...Object.fromEntries(
      MEALS.map(({ key }) => [key, formData.get(`${date}:${key}`) === "on"]),
    ),
  }));

export async function createExpenseRequest(
  travelId: number,
  dates: string[],
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  let id: number;
  try {
    ({ id } = await api<{ id: number }>("/expense-requests", {
      method: "POST",
      body: {
        travelId,
        fundCode: text(formData, "fundCode"),
        days: mealDays(dates, formData),
      },
    }));
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/expenses");
  revalidatePath(`/travel/${travelId}`);
  redirect(`/expenses/${id}?submitted=1`);
}

/** Edits a request that was sent back and resubmits it to the controllers. */
export async function updateExpenseRequest(
  id: number,
  dates: string[],
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  try {
    await api(`/expense-requests/${id}`, {
      method: "PATCH",
      body: {
        fundCode: text(formData, "fundCode"),
        days: mealDays(dates, formData),
      },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/expenses", "layout");
  redirect(`/expenses/${id}?submitted=1`);
}

const STEP_DONE = {
  check: "Checked and sent to the approver.",
  "send-back": "Sent back to the requester.",
  approve: "Request approved.",
  reject: "Request rejected.",
};

/** A controller checks or sends back; the fund code manager approves, rejects or sends back. */
export async function decideExpenseRequest(
  id: number,
  step: keyof typeof STEP_DONE,
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const comment = text(formData, "comment");
  if (step === "send-back" && !comment)
    return { error: "Add a comment saying what to change." };
  try {
    await api(`/expense-requests/${id}/${step}`, {
      method: "POST",
      body: { comment: comment || undefined },
    });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/expenses", "layout");
  return { success: STEP_DONE[step] };
}

export async function cancelExpenseRequest(id: number): Promise<FormState> {
  try {
    await api(`/expense-requests/${id}/cancel`, { method: "POST" });
  } catch (error) {
    return { error: errorMessage(error) };
  }
  revalidatePath("/expenses", "layout");
  return { success: "Request cancelled." };
}
