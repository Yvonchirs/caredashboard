import { wrap } from '@mikro-orm/core';
import { computeActivityStatus } from './date.util.js';
import type { Activity, ExpenseRequest, FundCode, Notice, Project, TravelRequest, TravelSignOff, User } from '../entities/index.js';

export function serializeUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    jobTitle: user.jobTitle ?? null,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    canPostNotices: user.role === 'admin' || user.canPostNotices,
    canSeeWorkStatus: user.role === 'admin' || user.canSeeWorkStatus,
    isExpenseController: user.isExpenseController,
    projects: user.projects.isInitialized()
      ? user.projects.getItems().map((p) => ({ id: p.id, name: p.name, code: p.code }))
      : [],
    manager: user.manager && wrap(user.manager).isInitialized() ? serializeStaffRef(user.manager) : null,
    createdAt: user.createdAt,
  };
}

export function serializeProjectRef(project: Project) {
  return { id: project.id, name: project.name, code: project.code };
}

export function serializeStaffRef(user: User) {
  return { id: user.id, name: user.name, jobTitle: user.jobTitle ?? null };
}

export function serializeActivity(activity: Activity) {
  return {
    id: activity.id,
    title: activity.title,
    description: activity.description ?? null,
    date: activity.date,
    endDate: activity.endDate ?? activity.date,
    startTime: activity.startTime ?? null,
    endTime: activity.endTime ?? null,
    location: activity.location,
    status: computeActivityStatus(activity),
    project: serializeProjectRef(activity.project),
    author: serializeStaffRef(activity.author),
    collaborators: activity.collaborators.isInitialized()
      ? activity.collaborators.getItems().map(serializeStaffRef)
      : [],
    photos: activity.photos.isInitialized()
      ? activity.photos.getItems().map((photo) => ({ id: photo.id, url: `/uploads/${photo.filename}`, caption: photo.caption ?? null }))
      : [],
    outcome: activity.outcome ?? null,
    createdAt: activity.createdAt,
  };
}

/** `date` overrides the stored date with a specific occurrence of a recurring deadline. */
export function serializeNotice(notice: Notice, date = notice.date) {
  return {
    id: notice.id,
    kind: notice.kind,
    title: notice.title,
    details: notice.details ?? null,
    date,
    time: notice.time ?? null,
    recurrence: notice.recurrence ?? null,
    recurUntil: notice.recurUntil ?? null,
    author: serializeStaffRef(notice.author),
    createdAt: notice.createdAt,
  };
}

export function serializeTravelRequest(request: TravelRequest) {
  return {
    id: request.id,
    traveller: serializeStaffRef(request.traveller),
    approver: serializeStaffRef(request.approver),
    destination: request.destination,
    purpose: request.purpose,
    departureDate: request.departureDate,
    departureTime: request.departureTime ?? null,
    returnDate: request.returnDate,
    returnTime: request.returnTime ?? null,
    businessUnit: request.businessUnit ?? null,
    account: request.account ?? null,
    deptId: request.deptId ?? null,
    fundCode: request.fundCode ?? null,
    projectId: request.projectId ?? null,
    activityId: request.activityId ?? null,
    sourceType: request.sourceType ?? null,
    category: request.category ?? null,
    comments: request.comments ?? null,
    status: request.status,
    returnComment: request.returnComment ?? null,
    returnedAt: request.returnedAt ?? null,
    decisionComment: request.decisionComment ?? null,
    decidedAt: request.decidedAt ?? null,
    createdAt: request.createdAt,
  };
}

export function serializeTravelSignOff(signOff: TravelSignOff) {
  return {
    id: signOff.id,
    kind: signOff.kind,
    place: signOff.place,
    date: signOff.date,
    time: signOff.time,
    authorityName: signOff.authorityName,
    authorityPhone: signOff.authorityPhone,
    signature: signOff.signature,
    latitude: signOff.latitude ?? null,
    longitude: signOff.longitude ?? null,
    accuracy: signOff.accuracy ?? null,
    locationName: signOff.locationName ?? null,
    createdAt: signOff.createdAt,
  };
}

/** A project seen as a fund code, with the manager who approves expenses charged to it. */
export function serializeFundCode(project: Project) {
  return {
    code: project.code,
    projectId: project.id,
    name: project.name,
    isActive: project.isActive,
    manager: project.fundManager ? serializeStaffRef(project.fundManager) : null,
  };
}

/** A typed-in fund code that is not a project code. */
export function serializeOtherFundCode(fundCode: FundCode) {
  return { code: fundCode.code, projectId: null, name: null, isActive: true, manager: serializeStaffRef(fundCode.manager) };
}

export function serializeExpenseRequest(request: ExpenseRequest) {
  return {
    id: request.id,
    kind: request.kind,
    travel: serializeTravelRequest(request.travel),
    requester: serializeStaffRef(request.requester),
    approver: serializeStaffRef(request.approver),
    fundCode: request.fundCode,
    days: request.days,
    rates: { breakfast: request.breakfastRate, lunch: request.lunchRate, dinner: request.dinnerRate },
    total: request.total,
    status: request.status,
    checkedBy: request.checkedBy ? serializeStaffRef(request.checkedBy) : null,
    checkedAt: request.checkedAt ?? null,
    history: request.history ?? [],
    decisionComment: request.decisionComment ?? null,
    decidedAt: request.decidedAt ?? null,
    createdAt: request.createdAt,
  };
}
