import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import express from "express";
import { safeLink, type Section } from "../shared/profile";

process.env.NODE_ENV = "test";
delete process.env.DATABASE_URL;
delete process.env.STRIPE_SECRET_KEY;
delete process.env.STRIPE_WEBHOOK_SECRET;
const { pgliteClient: pg, ensureLocalSchema } = await import("../server/db");
const { registerRoutes } = await import("../server/routes");
await ensureLocalSchema();
await ensureLocalSchema();
const app = express();
app.use(express.json());
const server = await registerRoutes(app);
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + (server.address() as any).port + "/api/";
function session() {
  let cookie = "";
  return async (
    path: string,
    body?: any,
    status = 200,
    method = body ? "POST" : "GET",
    key = randomUUID(),
  ) => {
    const res = await fetch(base + path, {
      method,
      headers: { cookie, "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify(body),
    });
    cookie = res.headers.get("set-cookie")?.split(";")[0] || cookie;
    const data = await res.json().catch(() => null);
    assert.equal(
      res.status,
      status,
      method + " " + path + " got " + res.status + " " + data?.message,
    );
    return data;
  };
}
try {
  process.env.NODE_ENV = "production";
  // A separately loaded billing module uses the production guard without touching live infrastructure.
  const production = await import("../server/billing.ts?production");
  await assert.rejects(
    () => Promise.resolve().then(() => production.paymentUnavailable()),
    /unavailable/,
  );
  process.env.NODE_ENV = "test";
  const a = session(),
    b = session(),
    c = session(),
    anon = session();
  const sub = "subscription/subscribe",
    pack = "subscription/credits/topup",
    pay = "subscription/checkout/";
  const entries: Record<string, any[]> = {
    skills: ["React", "Python", "Writing"].map((name) => ({ name })),
    education: ["BA", "MBA", "PhD"].map((degree) => ({
      degree,
      university: "University",
      startYear: 2022,
      pursuing: true,
    })),
    projects: ["One", "Two", "Three"].map((name) => ({ name, link: "Example.org" })),
    experiences: ["Analyst", "Manager", "Director"].map((role) => ({
      role,
      company: "Company",
      duration: "2020-2022",
    })),
  };
  const plans = await anon("subscription/plans");
  assert.deepEqual(
    plans.map((p: any) => [p.price, p.credits]),
    [
      [199900, 500],
      [299900, 1000],
    ],
  );
  for (const k of ["profile", "credits", ...Object.keys(entries)]) await anon(k, undefined, 401);
  for (const k of [sub, pack, "upload", "profile/share", ...Object.keys(entries)])
    await anon(k, {}, 401);
  const password = "Aa1!" + randomUUID();
  const user = await a("register", { email: "a@gmail.com", password }, 201);
  const other = await b("register", { email: "b@gmail.com", password }, 201);
  const duplicateUser = await c("register", { email: "duplicates@gmail.com", password }, 201);
  assert(!user.password && user.id !== other.id);
  assert.equal((await a("credits")).creditsRemaining, 0);
  await a("profile", { name: "AB" }, 403, "PUT");
  await a(sub, { planType: "Pro" }, 400);
  await a(sub, { planType: "Basic", amount: 1, userId: other.id }, 400);
  await a(pack, { packId: "small" }, 403);
  await anon("subscription/preview/Basic", undefined, 401);
  await a("subscription/preview/Pro", undefined, 400);
  for (const plan of plans) {
    assert.deepEqual(await a("subscription/preview/" + plan.name), plan);
    await Promise.all([1, 2].map(() => a(sub, { planType: plan.name }, 503)));
  }
  const previousOrder = randomUUID();
  await a(pay + previousOrder, { action: "confirm" }, 503);
  assert.equal((await a("credits")).hasSubscription, false);
  for (const table of ["subscriptions", "credit_purchases", "checkouts"])
    assert.equal((await pg!.query("select * from " + table)).rows.length, 0);
  console.log(
    "PASS public catalog, authenticated preview, invalid selections and closed payment routes",
  );

  // Existing subscriber fixtures for profile tests, independent of the checkout API.
  for (const [id, plan] of [
    [user.id, plans[0]],
    [other.id, plans[1]],
    [duplicateUser.id, plans[0]],
  ]) {
    await pg!.query(
      `insert into subscriptions
      (user_id,plan_type,credits_allocated,credits_remaining,end_date,demo)
      values ($1,$2,$3,$3,now()+interval '1 month',true)`,
      [id, plan.name, plan.credits],
    );
  }
  await a("subscription/preview/Basic", undefined, 409);
  await a(sub, { planType: "Premium" }, 409);

  // Backend duplicate contract tests intentionally bypass the editor.
  // Each successful section save costs once. Rejected duplicates do not charge.
  const duplicateCases: Record<string, {
    first: any;
    equivalent: any;
    distinct: any;
  }> = {
    skills: {
      first: { name: "  React   Native  " },
      equivalent: { name: "react native" },
      distinct: { name: "React Router" },
    },
    education: {
      first: {
        degree: "B.Tech",
        university: "  State   University ",
        specialization: "Computer Science",
        startYear: 2018,
        endYear: 2022,
        pursuing: false,
      },
      equivalent: {
        degree: " b.tech ",
        university: "state university",
        specialization: "computer   science",
        startYear: 2018,
        endYear: 2022,
        pursuing: false,
      },
      distinct: {
        degree: "M.Tech",
        university: "State University",
        specialization: "Computer Science",
        startYear: 2022,
        pursuing: true,
      },
    },
    projects: {
      first: { name: "  Portfolio   App ", link: "Example.org" },
      equivalent: { name: "portfolio app", link: "https://EXAMPLE.ORG/" },
      distinct: { name: "Portfolio App v2", link: "https://example.org/" },
    },
    experiences: {
      first: { company: "  Acme   Labs ", role: " Senior Engineer ", duration: "2020 - 2022" },
      equivalent: { company: "acme labs", role: "senior engineer", duration: "2020-2022" },
      distinct: { company: "Acme Labs", role: "Engineering Manager", duration: "2020-2022" },
    },
  };
  let duplicateCredits = 500;
  for (const [key, test] of Object.entries(duplicateCases)) {
    const first = await c(key, test.first, 200);
    duplicateCredits -= 5;
    await c(key, test.equivalent, 409);
    assert.equal((await c("credits")).creditsRemaining, duplicateCredits);
    const distinct = await c(key, test.distinct, 200);
    duplicateCredits -= 5;
    assert.equal(distinct.profile[key].length, 2);
    const rowsBeforeConcurrent = await c(key);
    const concurrent = await Promise.allSettled([
      c(key, test.equivalent),
      c(key, { ...test.equivalent }),
    ]);
    assert.equal(concurrent.filter((result) => result.status === "fulfilled").length, 0);
    assert.equal((await c(key)).length, rowsBeforeConcurrent.length);
    assert.equal((await c("credits")).creditsRemaining, duplicateCredits);
    console.log("PASS", key, "normalized duplicate, legitimate distinction, backend bypass and concurrent rejection");
  }
  assert.deepEqual(
    (await pg!.query("select count(*)::int as count from skills where user_id=$1", [duplicateUser.id])).rows[0],
    { count: 2 },
  );
  await a("profile", { name: "Alice", phone: "+91 9876543210", title: "Engineer" }, 200, "PUT");
  await a("profile", { name: "Alice" }, 200, "PUT");
  assert.equal((await a("credits")).creditsRemaining, 495);
  assert(!(await b("profile")).name);
  await b("profile", { name: "Bob" }, 200, "PUT");
  assert.equal((await a("profile?userId=" + other.id)).name, "Alice");
  assert.equal((await a("credits?userId=" + other.id)).creditsRemaining, 495);
  const privateRow = await b("skills", { name: "Angular" });
  const foreignId = privateRow.profile.skills[0].id;
  await a("skills/" + foreignId, { name: "Test" }, 403, "PUT");
  await a("skills/" + foreignId, undefined, 403, "DELETE");
  await a("profile", { photoUrl: "/uploads/" + other.id + "-notmine.png" }, 403, "PUT");
  await pg!.query(
    "insert into education(user_id,degree,university,duration) values ($1,'Legacy','School','2018 - 2021')",
    [other.id],
  );
  await ensureLocalSchema();
  const legacy = (await b("education"))[0];
  assert.equal(legacy.startYear, 2018);
  assert.equal(legacy.endYear, 2021);
  assert.equal(legacy.duration, "2018 - 2021");
  assert.equal((await b("profile")).name, "Bob");
  await a("profile", { userId: other.id }, 400, "PUT");
  await a("education", { ...entries.education[0], pursuing: false, endYear: 2020 }, 400);
  await a("education", { ...entries.education[0], startYear: 2022, endYear: 2021 }, 400);
  await a("education", { ...entries.education[0], startYear: 3000 }, 400);
  const tooManyWords = Array.from({ length: 1001 }, (_, i) => "word" + i).join(" ");
  await a("profile", { bio: tooManyWords }, 400, "PUT");
  await a("projects", { name: "Too many words", description: tooManyWords }, 400);
  await a("projects", { name: "x", link: "javascript:alert(0)" }, 400);
  assert.equal(safeLink("Example.com"), "https://example.com/");
  for (const link of ["", "javascript:alert(1)", "file:///x", "bad url", "data:text/html,x"])
    assert(!safeLink(link));
  let remaining = 495;
  async function storedProfileRows() {
    const snapshot: Record<string, Record<string, unknown>[]> = {};
    for (const table of ["profiles", "skills", "education", "projects", "experiences"]) {
      snapshot[table] = (await pg!.query(`select * from ${table} order by id`)).rows;
    }
    return snapshot;
  }
  for (const [key, changes] of Object.entries(entries)) {
    const id = randomUUID();
    const before = await a("profile");
    await Promise.all([1, 2].map(() => a(key, { changes }, 200, "PUT", id)));
    const rows = await a(key);
    assert.equal(rows.length, 3);
    remaining -= 5;
    assert.equal((await a("credits")).creditsRemaining, remaining);
    const dup =
      key === "skills"
        ? { name: " REACT " }
        : key === "projects"
          ? { name: " one ", link: "https://example.org/" }
          : changes[0];
    await a(key, dup, 409);
    await a(
      key,
      {
        changes: [
          {
            id: rows[0].id,
            ...changes.find(
              (x) =>
                x.name === rows[0].name && x.role === rows[0].role && x.degree === rows[0].degree,
            ),
          },
        ],
      },
      200,
      "PUT",
    );
    const stored = await storedProfileRows();
    const target = rows[1].id;
    assert.equal(stored[key].filter((row) => row.user_id === user.id).length, 3);
    await anon(key + "/" + target, undefined, 401, "DELETE");
    await a(key, {}, 200, "PUT");
    await a(key, { deleted: [1] }, 400, "PUT");
    await a(key, { deleted: [target, target] }, 400, "PUT");
    await a(key, { deleted: [target], changes: [{ id: target }] }, 400, "PUT");
    await a(key, { deleted: rows.map((row: any) => row.id) }, 400, "PUT");
    await a(key, { deleted: [target, rows[2].id], confirmedDeletionCount: 3 }, 400, "PUT");
    await b(key, { deleted: [target] }, 403, "PUT");
    await b(key + "/" + rows[1].id, {}, 403, "PUT");
    await b(key + "/" + rows[1].id, undefined, 403, "DELETE");
    await a(key, { deleted: [rows[1].id], changes: [{}] }, 400, "PUT");
    assert.deepEqual(await a(key), rows);
    assert.deepEqual(await storedProfileRows(), stored);
    const requestId = randomUUID();
    await a(key, { deleted: [target] }, 200, "PUT", requestId);
    await a(key, { deleted: [target] }, 200, "PUT", requestId);
    stored[key] = stored[key].filter((row) => row.id !== target);
    assert.deepEqual(await storedProfileRows(), stored);
    const after = await a("profile");
    assert.deepEqual(after[key], [rows[0], rows[2]]);
    for (const k of Object.keys(entries)) if (k !== key) assert.deepEqual(after[k], before[k]);
    assert.equal((await a("credits")).creditsRemaining, remaining);
    console.log(
      "PASS",
      key,
      "batch, retry, duplicate, no-op, ownership, rollback and middle deletion",
    );
  }
  const oldSkills = await a("skills");
  await a(
    "skills",
    {
      changes: [
        { id: oldSkills[0].id, name: "Go" },
        { id: oldSkills[1].id, name: "JS" },
        { name: "TS" },
      ],
    },
    200,
    "PUT",
  );
  assert.equal((await a("skills")).length, 3);
  assert.equal((await a("credits")).creditsRemaining, remaining - 5);
  await a("skills", { changes: [{ name: "Web  Design" }, { name: " web design " }] }, 409, "PUT");
  await a("skills", { changes: [{ name: "TS" }, { name: "New" }] }, 409, "PUT");
  const slug = (await a("profile/share", {})).shareSlug;
  const shared = await anon("profile/share/" + slug);
  assert.equal(shared.name, "Alice");
  assert(!shared.phone && !shared.userId && !shared.skills[0].userId);
  await a("logout", {}, 204);
  await a("profile", undefined, 401);
  await a("login", { username: user.email, password });
  assert.equal((await a("profile")).title, "Engineer");
  assert.equal((await a("credits")).creditsRemaining, remaining - 5);
  for (const n of [4, 0, 5]) {
    await pg!.query("UPDATE subscriptions SET credits_remaining=$1 WHERE user_id=$2", [n, user.id]);
    if (n < 5) {
      const prior = await storedProfileRows();
      await a(
        "skills",
        {
          deleted: [(await a("skills"))[1].id],
          changes: [{ name: "Blocked mixed edit" }],
        },
        403,
        "PUT",
      );
      assert.deepEqual(await storedProfileRows(), prior);
      await a("profile", { name: "Blocked" }, 403, "PUT");
      await a("skills", { name: "Blocked" }, 403);
      assert.equal((await a("profile")).name, "Alice");
      assert.equal((await a("credits")).creditsRemaining, n);
    } else {
      const results = await Promise.allSettled([
        a("skills", { name: "Last" }),
        a("skills", { name: "More" }),
      ]);
      assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
      assert.equal((await a("credits")).creditsRemaining, 0);
      assert.equal((await a("skills")).length, 4);
    }
  }
  console.log("PASS mixed edits, relogin, sharing, 0/4/5 credits, atomic concurrency");
  await a(pack, { packId: "large", credits: 999, amount: 1 }, 400);
  const packs = await a("subscription/packs");
  assert.deepEqual(
    packs.map((p: any) => [p.price, p.credits]),
    [
      [50000, 100],
      [2500, 250],
      [5000, 500],
    ],
  );
  for (const item of packs) await a(pack, { packId: item.id }, 503);
  assert.equal((await a("credits")).creditsRemaining, 0);
  assert.equal((await pg!.query("select * from credit_purchases")).rows.length, 0);
  assert.equal((await b("credits")).creditsRemaining, 990);
  await a("subscription/cancel", {});
  assert.equal((await a("credits")).status, "Active");
  await pg!.query("update subscriptions set end_date=now()-interval '1 hour' where user_id=$1", [
    user.id,
  ]);
  assert.equal((await a("credits")).status, "Cancelled");
  await a(pack, { packId: "medium" }, 403);
  await pg!.query("update subscriptions set credits_remaining=0 where user_id=$1", [other.id]);
  await b(sub, { planType: "Basic" }, 503);
  assert.equal((await b("credits")).planType, "Premium");
  // Reset only the isolated balance fixture for rollback and record tests.
  await pg!.query("update subscriptions set credits_remaining=500 where user_id=$1", [other.id]);
  assert.equal(
    (await pg!.query("select * from subscriptions where user_id=$1 and active", [other.id])).rows
      .length,
    1,
  );
  const { locked, savePersonal, saveSection } = await import("../server/storage");
  const { requireCredits } = await import("../server/billing");
  await assert.rejects(
    locked(other.id, async (tx) => {
      await savePersonal(tx, other, { name: "Rollback" });
      await requireCredits(tx, other.id);
      throw new Error("Forced failure before commit");
    }),
    /Forced failure/,
  );
  assert.equal((await b("profile")).name, "Bob");
  assert.equal((await b("credits")).creditsRemaining, 500);
  for (const [key, changes] of Object.entries(entries)) {
    const snapshot = await b(key);
    const created = await b(key, changes[0]);
    const id = created.profile[key].find(
      (r: any) => !snapshot.some((old: any) => old.id === r.id),
    ).id;
    await b(key + "/" + id, changes[1], 200, "PUT");
    await b(key + "/" + id, undefined, 200, "DELETE");
    assert.deepEqual(await b(key), snapshot);
  }
  assert.equal((await b("credits")).creditsRemaining, 460);
  const baseline = (await b("profile")).skills[0];
  const expected = { [baseline.id]: baseline };
  await b(
    "skills",
    {
      expected,
      changes: [{ id: baseline.id, proficiency: "Advanced" }],
    },
    200,
    "PUT",
  );
  const conflict = await b(
    "skills",
    {
      expected,
      changes: [{ ...baseline, name: "Stale rename" }],
    },
    409,
    "PUT",
  );
  assert.equal(conflict.code, "STALE");
  await b("skills", { expected, deleted: [baseline.id] }, 409, "PUT");
  await b("profile", { name: "Stale", expected: { name: "Earlier" } }, 409, "PUT");
  assert.equal((await b("credits")).creditsRemaining, 455);
  const merged = await b(
    "skills",
    {
      expected,
      changes: [{ id: baseline.id, name: "Renamed" }],
    },
    200,
    "PUT",
  );
  assert.equal(merged.profile.skills[0].proficiency, "Advanced");
  assert.equal(merged.profile.skills[0].name, "Renamed");
  assert.equal(merged.profile.name, "Bob");
  assert.equal(merged.balance.creditsRemaining, 450);
  console.log("PASS stale edits and removals rejected without charge, independent fields merged");
  // One updated record, one new record and one removal in each section.
  // Compare persisted rows, including data outside the submitting account.
  let credits = 450;
  for (const [key, examples] of Object.entries(entries)) {
    const inserted = await b(key, { changes: examples }, 200, "PUT");
    credits -= 5;
    assert.equal(inserted.balance.creditsRemaining, credits);
    const rows = inserted.profile[key];
    const [first, second, untouched] = rows.slice(-3);
    const field = {
      skills: "name",
      education: "university",
      projects: "name",
      experiences: "role",
    }[key]!;
    const edit = { id: first.id, [field]: "Updated " + key };
    const create = { ...examples[1], [field]: "Additional " + key };
    const batch = { changes: [edit, create], deleted: [second.id] };
    const stored = await storedProfileRows();
    await b(key, { ...batch, changes: [edit, create, {}] }, 400, "PUT");
    await a(key, batch, 403, "PUT");
    await assert.rejects(
      locked(other.id, async (tx) => {
        assert(await saveSection(tx, other.id, key as Section, batch));
        await requireCredits(tx, other.id);
        throw Error("Section commit aborted");
      }),
      /Section commit aborted/,
    );
    assert.deepEqual(await storedProfileRows(), stored);
    assert.equal((await b("credits")).creditsRemaining, credits);
    const requestId = randomUUID();
    const [saved, replay] = await Promise.all(
      [1, 2].map(() => b(key, batch, 200, "PUT", requestId)),
    );
    credits -= 5;
    assert.equal(saved.balance.creditsRemaining, credits);
    assert.deepEqual(replay, saved);
    const result = saved.profile[key];
    assert.equal(result.length, rows.length);
    assert.equal(result.find((r: any) => r.id === first.id)[field], edit[field]);
    assert.equal(result.filter((r: any) => r[field] === create[field]).length, 1);
    assert(!result.some((r: any) => r.id === second.id));
    assert.deepEqual(
      result.find((r: any) => r.id === untouched.id),
      untouched,
    );
    const after = await storedProfileRows();
    for (const table of Object.keys(after)) {
      const keep = (r: any) =>
        table !== key ||
        (r.id !== first.id && r.id !== second.id && stored[key].some((old) => old.id === r.id));
      assert.deepEqual(after[table].filter(keep), stored[table].filter(keep));
    }
    assert.deepEqual((await b("profile"))[key], result);
    console.log("PASS", key, "atomic mixed save, single debit, retry and omitted rows");
  }
  console.log("PASS forced pre-commit rollback and legacy CRUD");

  // Validation & 1000-word limit contract tests
  await anon("register", { email: "weak@gmail.com", password: "weak" }, 400);
  await anon("register", { email: "weak2@gmail.com", password: "alllowercase1!" }, 400);
  await anon("register", { email: "notgmail@example.org", password }, 400);
  await anon("register", { email: "longuser@gmail.com", username: "a".repeat(31), password }, 400);

  const words1000 = Array.from({ length: 200 }, (_, i) => "word" + i).join("  \n ");
  const words1001 = words1000 + " extra";
  await b("profile", { bio: words1001 }, 400, "PUT");
  await b("profile", { phone: "+91 12345" }, 400, "PUT");
  await b("profile", { phone: "+91 98765abcde" }, 400, "PUT");
  await b("profile", { linkedin: "https://example.com/in/user" }, 400, "PUT");
  await b("profile", { github: "https://github.com/user/repo" }, 400, "PUT");
  const currentProf = await b("profile");
  await b(
    "profile",
    {
      bio: words1000,
      phone: "+91 9876543210",
      linkedin: "https://www.linkedin.com/in/priya-sharma",
      github: "https://github.com/priyasharma",
      website: "https://priya.dev",
      expected: {
        bio: currentProf.bio ?? null,
        phone: currentProf.phone ?? null,
        linkedin: currentProf.linkedin ?? null,
        github: currentProf.github ?? null,
        website: currentProf.website ?? null,
      },
    },
    200,
    "PUT",
  );
  await b("skills", { changes: [{ name: "x".repeat(51) }] }, 400, "PUT");
  await b("skills", { changes: [{ name: "C++", proficiency: "Wizard" }] }, 400, "PUT");
  await b("skills", { changes: [{ name: "C++", proficiency: "Expert" }], expected: {} }, 200, "PUT");
  await b("skills", { changes: [{ name: ".NET", proficiency: "Advanced" }], expected: {} }, 200, "PUT");
  await b(
    "education",
    { changes: [{ degree: "B.Tech", university: "A", startYear: 2020, endYear: 2024 }] },
    400,
    "PUT",
  );
  await b(
    "education",
    {
      changes: [
        { degree: "B.Tech", university: "IIT Delhi", startYear: 2020, endYear: 2024, cgpa: "11", cgpaScale: "10" },
      ],
    },
    400,
    "PUT",
  );
  await b(
    "education",
    {
      changes: [
        {
          degree: "B.Tech",
          university: "IIT Delhi",
          startYear: 2020,
          endYear: 2024,
          cgpa: "9.2",
          cgpaScale: "10",
          percentage: "92",
        },
      ],
      expected: {},
    },
    200,
    "PUT",
  );
  await b(
    "experiences",
    { changes: [{ role: "Engineer", company: "Acme", startDate: "2099-01-01" }] },
    400,
    "PUT",
  );
  await b(
    "experiences",
    { changes: [{ role: "Engineer", company: "Acme", duration: "2022-2023", description: words1001 }] },
    400,
    "PUT",
  );
  await b(
    "experiences",
    {
      changes: [
        {
          role: "Senior Engineer",
          company: "Acme Corp",
          employmentType: "Full-time",
          location: "Bengaluru",
          startDate: "2022-01-01",
          currentlyWorking: true,
          description: words1000,
        },
      ],
      expected: {},
    },
    200,
    "PUT",
  );
  await b(
    "projects",
    { changes: [{ name: "App", technologies: "React, react" }] },
    400,
    "PUT",
  );
  await b(
    "projects",
    { changes: [{ name: "App", githubUrl: "https://github.com/onlyuser" }] },
    400,
    "PUT",
  );
  await b(
    "projects",
    { changes: [{ name: "App", description: words1001 }] },
    400,
    "PUT",
  );
  await b(
    "projects",
    {
      changes: [
        {
          name: "Canar App",
          role: "Lead",
          technologies: "React, TypeScript, Node.js",
          githubUrl: "https://github.com/org/canar",
          startDate: "2024-01-01",
          endDate: "2024-06-01",
          description: words1000,
        },
      ],
      expected: {},
    },
    200,
    "PUT",
  );
  console.log("PASS validation rules, 1000-word limits, phone, URLs and expected payload");

  console.log(
    "PASS pack pricing, no unverified credits or plan replacement, existing plan cancellation",
  );
} finally {
  server.close();
  await pg!.close();
}
