// tests/api.test.js  (PsychHelp-Server)
// Install:  npm install --save-dev jest
// Run:      start the backend first, then   BASE_URL=http://localhost:5000 npx jest
// IMPORTANT: use a TEST database with fake data. Some tests create records.
// Needs Node 18+ (built-in fetch). Add to package.json:  "scripts": { "test": "jest" }

const BASE = process.env.BASE_URL || "http://localhost:5000";
const TOKEN = process.env.TEST_TOKEN || ""; // optional bearer token if your routes need it
const FAKE_ID = "000000000000000000000000"; // valid-looking id that does not exist

const call = async (method, path, body) => {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* not json */ }
  return { status: res.status, data };
};

describe("PsychHelp API", () => {
  test("TC-01: GET / returns server message", async () => {
    const r = await call("GET", "/");
    expect(r.status).toBe(200);
  });

  test("TC-02: GET /api/psychologists returns a list", async () => {
    const r = await call("GET", "/api/psychologists");
    expect(r.status).toBe(200);
    expect(Array.isArray(r.data)).toBe(true);
  });

  test("TC-03: GET /api/psychologist/:userId for a profile", async () => {
    const list = await call("GET", "/api/psychologists");
    if (!Array.isArray(list.data) || list.data.length === 0) {
      console.warn("No psychologist in test DB - add one to run TC-03");
      return;
    }
    const id = list.data[0].userId;
    const r = await call("GET", `/api/psychologist/${id}`);
    expect(r.status).toBe(200);
  });

  test("TC-04: save profile without userId -> 400", async () => {
    const r = await call("POST", "/api/psychologist/profile", { profile: {} });
    expect(r.status).toBe(400);
  });

  test("TC-05: create hire request with valid ids -> 201", async () => {
    const r = await call("POST", "/api/hire", {
      psychologistId: "test-psychologist-1",
      clientId: "test-client-1",
    });
    expect(r.status).toBe(201);
  });

  test("TC-06: create hire request without ids -> 400", async () => {
    const r = await call("POST", "/api/hire", {});
    expect(r.status).toBe(400);
  });

  test("TC-07: update unknown request -> 404", async () => {
    const r = await call("PATCH", `/api/hire/${FAKE_ID}`, { status: "accepted" });
    expect(r.status).toBe(404);
  });

  test("TC-08: comment without required fields -> 400", async () => {
    const r = await call("POST", "/api/comments", {});
    expect(r.status).toBe(400);
  });

  test("TC-09: comment without a hire record -> 403", async () => {
    const r = await call("POST", "/api/comments", {
      psychologistId: "no-such-psychologist",
      userId: "no-such-user",
      text: "test comment",
    });
    expect(r.status).toBe(403);
  });
});