import type { EntityManager } from '@mikro-orm/core';
import { Seeder } from '@mikro-orm/seeder';
import { addDays, toIsoDate } from '../common/date.util.js';
import { hashPassword } from '../common/password.util.js';
import {
  Activity,
  ExpenseRequest,
  FundCode,
  MealRate,
  Notice,
  Project,
  TravelRequest,
  TravelSignOff,
  User,
  WORK_STATUSES,
  WorkStatus,
} from '../entities/index.js';

export const SEED_ADMIN = { email: 'admin@care.org.rw', password: 'Admin@12345' };
export const SEED_STAFF_PASSWORD = 'Staff@12345';

const PROJECTS = [
  { code: 'WEE', name: "Women's Economic Empowerment", location: 'Nyamagabe' },
  { code: 'VSLA', name: 'Village Savings & Loan Associations', location: 'Gicumbi' },
  { code: 'CRA', name: 'Climate-Resilient Agriculture', location: 'Nyaruguru' },
  { code: 'GBV', name: 'GBV Prevention & Response', location: 'Kigali' },
  { code: 'YSE', name: 'Youth Skills & Employment', location: 'Rubavu' },
  { code: 'MCH', name: 'Maternal & Child Health', location: 'Kayonza' },
];

const STAFF: { name: string; jobTitle: string; projects: string[] }[] = [
  { name: 'Aline Uwase', jobTitle: 'Field Officer', projects: ['WEE', 'VSLA'] },
  { name: 'Jean Claude Habimana', jobTitle: 'Project Manager', projects: ['CRA'] },
  { name: 'Diane Mukamana', jobTitle: 'M&E Specialist', projects: ['WEE', 'GBV', 'MCH'] },
  { name: 'Eric Niyonzima', jobTitle: 'Agronomist', projects: ['CRA', 'YSE'] },
  { name: 'Grace Ingabire', jobTitle: 'Gender Advisor', projects: ['GBV'] },
  { name: 'Patrick Mugisha', jobTitle: 'Youth Coordinator', projects: ['YSE'] },
  { name: 'Clarisse Uwimana', jobTitle: 'Health Officer', projects: ['MCH'] },
  { name: 'Emmanuel Nsengimana', jobTitle: 'Finance Officer', projects: ['VSLA', 'WEE'] },
];

const TEMPLATES: Record<string, { title: string; description: string; place: string }[]> = {
  WEE: [
    { title: 'Business skills training for women entrepreneurs', description: 'Module 3: pricing and record keeping with 28 participants.', place: 'Kitabi Sector' },
    { title: 'Market linkage visit with cooperative leaders', description: 'Met buyers to agree on quarterly supply volumes.', place: 'Nyamagabe Market' },
    { title: 'Coaching session for women-led enterprises', description: 'One-on-one follow-ups on growth plans.', place: 'Gasaka Sector' },
  ],
  VSLA: [
    { title: 'VSLA share-out meeting', description: 'Annual share-out for three savings groups.', place: 'Byumba Sector' },
    { title: 'Financial literacy refresher', description: 'Savings, credit and loan repayment scheduling.', place: 'Rukomo Sector' },
    { title: 'Group formation and constitution drafting', description: 'Two new groups formed, 45 members.', place: 'Kageyo Sector' },
  ],
  CRA: [
    { title: 'Demo plot planting: drought-tolerant beans', description: 'Farmer field school with lead farmers.', place: 'Ruheru Sector' },
    { title: 'Soil conservation terracing works', description: 'Community work supervising 1.2 ha of terraces.', place: 'Kibeho Sector' },
    { title: 'Weather advisory SMS rollout', description: 'Registered farmers for seasonal forecast alerts.', place: 'Nyaruguru District Office' },
  ],
  GBV: [
    { title: 'Community dialogue on positive masculinity', description: 'Facilitated session with couples and local leaders.', place: 'Kimironko Sector' },
    { title: 'Safe space session for adolescent girls', description: 'Life skills and referral pathways.', place: 'Gikondo Youth Centre' },
    { title: 'Coordination meeting with Isange One Stop Centre', description: 'Reviewed referrals and case follow-up.', place: 'Kacyiru' },
  ],
  YSE: [
    { title: 'TVET enrolment drive', description: 'Registered youth for tailoring and welding courses.', place: 'Gisenyi Sector' },
    { title: 'Job fair with local employers', description: '12 employers and 150 youth attended.', place: 'Rubavu Youth Centre' },
    { title: 'Mentorship circle kickoff', description: 'Paired graduates with business mentors.', place: 'Nyamyumba Sector' },
  ],
  MCH: [
    { title: 'Community health worker refresher training', description: 'Danger signs in pregnancy and newborn care.', place: 'Kabarondo Health Centre' },
    { title: 'Nutrition demonstration for mothers', description: 'Cooking demo with locally available foods.', place: 'Mukarange Sector' },
    { title: 'Antenatal care outreach', description: 'Mobile ANC clinic with the district hospital.', place: 'Rwinkwavu Sector' },
  ],
};

const START_TIMES = ['08:00', '08:30', '09:00', '10:00', '11:00', '13:30', '14:00', '15:00'];

function mondayOf(date: Date): string {
  const offset = (date.getDay() + 6) % 7;
  return toIsoDate(new Date(date.getFullYear(), date.getMonth(), date.getDate() - offset));
}

export class DatabaseSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    const projects = new Map(
      PROJECTS.map((p) => [
        p.code,
        em.create(Project, {
          ...p,
          location: `${p.location} District`,
          description: `${p.name} programme implemented by CARE Rwanda and partners in ${p.location}.`,
        }),
      ]),
    );
    em.create(Project, {
      code: 'ERP24',
      name: 'Emergency Response 2024',
      location: 'Western Province',
      description: 'Closed flood response programme.',
      isActive: false,
    });

    const admin = em.create(User, {
      name: 'System Administrator',
      email: SEED_ADMIN.email,
      jobTitle: 'IT Officer',
      role: 'admin',
      passwordHash: await hashPassword(SEED_ADMIN.password),
    });

    const staffHash = await hashPassword(SEED_STAFF_PASSWORD);
    const staff = STAFF.map((s) => {
      const user = em.create(User, {
        name: s.name,
        email: `${s.name.split(' ')[0].toLowerCase()}@care.org.rw`,
        jobTitle: s.jobTitle,
        role: 'staff',
        passwordHash: staffHash,
      });
      user.projects.set(s.projects.map((code) => projects.get(code)!));
      return { user, projects: s.projects };
    });

    em.create(User, {
      name: 'Former Employee',
      email: 'former@care.org.rw',
      jobTitle: 'Driver',
      role: 'staff',
      passwordHash: staffHash,
      isActive: false,
    });

    // Previous, current and next week, weekdays only, so every dashboard view has data.
    const monday = mondayOf(new Date());
    let n = 0;
    for (let day = -7; day < 14; day++) {
      if ((day + 7) % 7 >= 5) continue;
      const date = addDays(monday, day);
      for (const [i, member] of staff.entries()) {
        if ((i + day + 21) % 3 === 0) continue;
        const code = member.projects[(day + 21 + i) % member.projects.length];
        const template = TEMPLATES[code][(n + i) % TEMPLATES[code].length];
        em.create(Activity, {
          title: template.title,
          description: template.description,
          date,
          startTime: START_TIMES[(n * 5 + i) % START_TIMES.length],
          location: template.place,
          project: projects.get(code)!,
          author: member.user,
        });
        n++;
      }
    }

    // A multi-day workshop spanning Tuesday to Thursday of the current week.
    const [trainer, ...cofacilitators] = staff.filter((member) => member.projects.includes('CRA'));
    const workshop = em.create(Activity, {
      title: 'Climate-smart farming field school',
      description: 'Three-day residential training for lead farmers on terracing, mulching and drought-tolerant seed.',
      date: addDays(monday, 1),
      endDate: addDays(monday, 3),
      startTime: '08:30',
      endTime: '16:00',
      location: 'Kibeho Sector, Nyaruguru',
      project: projects.get('CRA')!,
      author: trainer.user,
    });
    workshop.collaborators.set(cofacilitators.map((member) => member.user));

    // Diane can post notices; a few deadlines and announcements for today and tomorrow.
    const diane = staff.find((member) => member.user.name.startsWith('Diane'))!.user;
    diane.canPostNotices = true;
    staff.find((member) => member.user.name.startsWith('Jean'))!.user.canSeeWorkStatus = true;
    const today = toIsoDate(new Date());
    const notices = [
      { kind: 'deadline', title: 'Q3 narrative reports due to M&E', details: 'Use the updated reporting template on SharePoint.', date: today, time: '17:00' },
      { kind: 'deadline', title: 'Fuel and per diem claims for September', date: today, time: '12:00' },
      { kind: 'announcement', title: 'All-staff meeting moved to Friday 10:00', details: 'Kigali office, main hall. Field teams can join online.', date: today },
      { kind: 'announcement', title: 'Country Director visiting Nyamagabe projects', date: addDays(today, 1) },
    ] as const;
    for (const notice of notices) em.create(Notice, { ...notice, author: diane });

    // Where staff say they are working today and tomorrow (a couple are left unset).
    for (const [i, member] of staff.entries()) {
      if (i === staff.length - 1) continue;
      for (const [offset, date] of [today, addDays(today, 1)].entries()) {
        em.create(WorkStatus, { user: member.user, date, status: WORK_STATUSES[(i + offset * 2) % WORK_STATUSES.length] });
      }
    }

    // Line managers approve travel: Jean Claude leads the field team, Grace the M&E and health staff.
    const byFirstName = (first: string) => staff.find((member) => member.user.name.startsWith(first))!.user;
    const jeanClaude = byFirstName('Jean');
    const grace = byFirstName('Grace');
    jeanClaude.manager = admin;
    grace.manager = admin;
    for (const first of ['Aline', 'Eric', 'Patrick', 'Emmanuel']) byFirstName(first).manager = jeanClaude;
    for (const first of ['Diane', 'Clarisse']) byFirstName(first).manager = grace;

    const codes = { businessUnit: 'RWA01', account: '542200', deptId: 'RW 0001' };
    em.create(TravelRequest, {
      ...codes,
      traveller: byFirstName('Aline'),
      approver: jeanClaude,
      destination: 'Nyamagabe District',
      purpose: 'Follow up business skills training and coach women-led enterprises in Kitabi and Gasaka sectors.',
      departureDate: addDays(today, 3),
      departureTime: '07:00',
      returnDate: addDays(today, 5),
      returnTime: '18:00',
      fundCode: 'CA792',
      projectId: 'CCANRW0012',
      activityId: '3.8',
    });
    const ericTrip = em.create(TravelRequest, {
      ...codes,
      traveller: byFirstName('Eric'),
      approver: jeanClaude,
      destination: 'Nyaruguru District',
      purpose: 'Co-facilitate the climate-smart farming field school in Kibeho Sector.',
      departureDate: addDays(monday, 1),
      departureTime: '06:30',
      returnDate: addDays(monday, 3),
      returnTime: '19:00',
      fundCode: 'CA815',
      projectId: 'CCANRW0031',
      status: 'approved',
      decisionComment: 'Approved. Share the training report when you are back.',
      decidedAt: new Date(),
    });
    em.create(TravelRequest, {
      ...codes,
      traveller: byFirstName('Diane'),
      approver: grace,
      destination: 'Kayonza District',
      purpose: 'Data quality audit of antenatal care outreach records.',
      departureDate: addDays(today, 1),
      departureTime: '08:00',
      returnDate: addDays(today, 1),
      returnTime: '17:00',
      status: 'rejected',
      decisionComment: 'Please move this to next week, after the Q3 reports are in.',
      decidedAt: new Date(),
    });

    // Expenses: placeholder meal rates (RWF), and fund code managers who differ from the line managers.
    const rates = { breakfast: 5000, lunch: 10000, dinner: 10000 };
    for (const [meal, amount] of Object.entries(rates)) em.create(MealRate, { meal: meal as keyof typeof rates, amount });
    em.create(FundCode, { code: 'CA792', name: "Women's economic empowerment award", manager: grace });
    const emmanuel = byFirstName('Emmanuel');
    // Expense controllers check requests against the policy before the fund code manager sees them.
    emmanuel.isExpenseController = true;
    diane.isExpenseController = true;
    const step = (action: 'submitted' | 'checked', by: User) => ({ action, by: { id: by.id, name: by.name }, at: new Date().toISOString(), comment: null });
    em.create(FundCode, { code: 'CA815', name: 'Climate-resilient agriculture award', manager: emmanuel });

    const priced = (days: { breakfast: boolean; lunch: boolean; dinner: boolean }[]) => ({
      breakfastRate: rates.breakfast,
      lunchRate: rates.lunch,
      dinnerRate: rates.dinner,
      total: (Object.keys(rates) as (keyof typeof rates)[]).reduce((sum, meal) => sum + days.filter((day) => day[meal]).length * rates[meal], 0),
    });

    const ericDays = [0, 1, 2].map((i) => ({ date: addDays(monday, 1 + i), breakfast: i > 0, lunch: true, dinner: i < 2 }));
    em.create(ExpenseRequest, {
      kind: 'advance',
      travel: ericTrip,
      requester: byFirstName('Eric'),
      approver: emmanuel,
      fundCode: 'CA815',
      days: ericDays,
      ...priced(ericDays),
      status: 'pending',
      checkedBy: diane,
      checkedAt: new Date(),
      history: [step('submitted', byFirstName('Eric')), step('checked', diane)],
    });

    // A finished trip with no advance, so Patrick claims his meals back afterwards.
    const patrickTrip = em.create(TravelRequest, {
      ...codes,
      traveller: byFirstName('Patrick'),
      approver: jeanClaude,
      destination: 'Rubavu District',
      purpose: 'Run the youth savings group refresher training in Gisenyi Sector.',
      departureDate: addDays(today, -9),
      departureTime: '07:30',
      returnDate: addDays(today, -8),
      returnTime: '17:30',
      fundCode: 'CA792',
      projectId: 'CCANRW0012',
      activityId: '2.4',
      status: 'approved',
      decisionComment: 'Approved.',
      decidedAt: new Date(),
    });
    // His arrival and departure are signed, which is what allows a reimbursement claim.
    const signature = `data:image/svg+xml,${encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="110"><path d="M10 80 C40 10 60 100 90 50 S140 20 160 70 S220 90 240 40 S290 60 310 30" fill="none" stroke="#090015" stroke-width="3"/></svg>',
    )}`;
    const gisenyi = { place: 'Rubavu District', latitude: -1.70278, longitude: 29.25639, accuracy: 25, locationName: 'Gisenyi Sector, Rubavu District' };
    em.create(TravelSignOff, {
      request: patrickTrip,
      kind: 'arrival',
      ...gisenyi,
      date: addDays(today, -9),
      time: '11:15',
      authorityName: 'Jeanne Uwera',
      authorityPhone: '+250 788 000 111',
      signature,
    });
    em.create(TravelSignOff, {
      request: patrickTrip,
      kind: 'departure',
      ...gisenyi,
      date: addDays(today, -8),
      time: '15:40',
      authorityName: 'Jeanne Uwera',
      authorityPhone: '+250 788 000 111',
      signature,
    });
    const patrickDays = [0, 1].map((i) => ({ date: addDays(today, -9 + i), breakfast: i > 0, lunch: true, dinner: i === 0 }));
    em.create(ExpenseRequest, {
      kind: 'reimbursement',
      travel: patrickTrip,
      requester: byFirstName('Patrick'),
      approver: grace,
      fundCode: 'CA792',
      days: patrickDays,
      ...priced(patrickDays),
      history: [step('submitted', byFirstName('Patrick'))],
    });
  }
}
