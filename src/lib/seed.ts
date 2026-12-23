import bcrypt from "bcryptjs";
import { query, queryOne, withTransaction } from "./db";

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (process.env.SEED_DEMO_DATA === "false") return;
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      console.error("Seed error:", err);
    });
  }
  await seedPromise;
}

async function runSeed(): Promise<void> {
  const existing = await queryOne<{ count: string }>("SELECT COUNT(*)::text AS count FROM users");
  if (existing && Number(existing.count) > 0) return;

  const passwordHash = await bcrypt.hash("Password@123", 10);

  await withTransaction(async (client) => {
    const check = await client.query<{ count: string }>("SELECT COUNT(*)::text AS count FROM users");
    if (Number(check.rows[0]?.count ?? 0) > 0) return;

    const modRes = await client.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, role, verification_status, verification_method, college_id_number, department, designation, bio, skills, email_verified_at)
       VALUES ($1,$2,$3,'MODERATOR','VERIFIED','SEEDED','MOD-001','Administration','Community Moderator','Keeping CampusConnect Social helpful, respectful, and spam-free.', ARRAY['Moderation','Governance'], NOW())
       RETURNING id`,
      ["moderator@spnrecararia.ac.in", passwordHash, "Aarav Verma (Moderator)"]
    );
    const modId = modRes.rows[0].id;

    const teacherRes = await client.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, role, verification_status, verification_method, college_id_number, department, designation, bio, skills, email_verified_at, approved_by)
       VALUES ($1,$2,$3,'TEACHER','VERIFIED','SEEDED','FAC-104','Computer Science','Assistant Professor','Teaching Distributed Systems, DBMS, and Algorithms.', ARRAY['Java','PostgreSQL','Algorithms','System Design'], NOW(), $4)
       RETURNING id`,
      ["teacher@spnrecararia.ac.in", passwordHash, "Prof. Neha Sharma", modId]
    );
    const teacherId = teacherRes.rows[0].id;

    const student1Res = await client.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, role, verification_status, verification_method, college_id_number, department, graduation_year, bio, skills, github_url, email_verified_at)
       VALUES ($1,$2,$3,'STUDENT','VERIFIED','EMAIL_DOMAIN','22CSE041','Computer Science',2026,'Building full-stack web apps, hackathon prototypes, and open-source campus tools.', ARRAY['Next.js','TypeScript','PostgreSQL','Java'], 'https://github.com/campus-builder', NOW())
       RETURNING id`,
      ["student@spnrecararia.ac.in", passwordHash, "Sudhanshu Sekhar"]
    );
    const student1Id = student1Res.rows[0].id;

    const student2Res = await client.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, role, verification_status, verification_method, college_id_number, department, graduation_year, bio, skills, email_verified_at)
       VALUES ($1,$2,$3,'STUDENT','VERIFIED','EMAIL_DOMAIN','23ECE019','Electronics & Comm',2027,'Embedded systems, IoT robotics, and UI/UX prototyping.', ARRAY['Python','Figma','Arduino','React'], NOW())
       RETURNING id`,
      ["ananya.ece@spnrecararia.ac.in", passwordHash, "Ananya Mishra"]
    );
    const student2Id = student2Res.rows[0].id;

    await client.query(
      `INSERT INTO users (email, password_hash, full_name, role, verification_status, verification_method, college_id_number, department, graduation_year, bio)
       VALUES ($1,$2,$3,'STUDENT','PENDING','COLLEGE_ID_APPROVAL','24ME012','Mechanical Engineering',2028,'Signed up with personal email and college roll number awaiting moderator approval.')`,
      ["rohan.pending@gmail.com", passwordHash, "Rohan Kumar"]
    );

    // 1. Projects & Achievements
    const p1 = await client.query<{ id: string }>(
      `INSERT INTO posts (author_id, type, title, body, department, tags, github_url, demo_url)
       VALUES ($1,'PROJECT','Smart Campus Bus & Attendance Tracker','Built a live campus shuttle ETA map and QR attendance helper using Next.js, Neon PostgreSQL, and Leaflet. Looking for feedback from juniors before college tech fest demo!', 'Computer Science', ARRAY['Next.js','PostgreSQL','Maps'], 'https://github.com/example/campus-tracker', 'https://campus-tracker.example.com')
       RETURNING id`,
      [student1Id]
    );
    await client.query(
      `INSERT INTO posts (author_id, type, title, body, department, tags, achievement_level)
       VALUES ($1,'ACHIEVEMENT','1st Runner-Up at Smart India Hackathon Internal Round','Our 4-member ECE + CSE squad pitched an edge-AI energy monitor for college hostels and advanced to the regional finals!', 'Electronics & Comm', ARRAY['SIH','IoT','Teamwork'], 'Hackathon Winner')`,
      [student2Id]
    );
    await client.query(
      `INSERT INTO post_likes (post_id, user_id) VALUES ($1, $2), ($1, $3)`,
      [p1.rows[0].id, student2Id, teacherId]
    );
    await client.query(
      `INSERT INTO post_comments (post_id, author_id, body)
       VALUES ($1, $2, 'Clean architecture! Make sure you index the GPS timestamp column before the fest demo.')`,
      [p1.rows[0].id, teacherId]
    );

    // 2. Academic Q&A
    const q1 = await client.query<{ id: string }>(
      `INSERT INTO questions (author_id, subject_tag, course_code, title, body, status)
       VALUES ($1,'DBMS','CS-501','Why does BCNF sometimes fail to preserve functional dependencies while 3NF always preserves them?','I understand 3NF allows prime attributes on the RHS, but in an exam derivation how should we explain why BCNF decomposition can lose a dependency like AB -> C?','RESOLVED')
       RETURNING id`,
      [student1Id]
    );
    const a1 = await client.query<{ id: string }>(
      `INSERT INTO answers (question_id, author_id, body, faculty_endorsed, endorsed_by)
       VALUES ($1,$2,'In BCNF, every non-trivial FD X -> Y requires X to be a superkey. Splitting a table to remove a violation can separate attributes belonging to another FD across two tables, making it impossible to check that FD without a join. 3NF explicitly relaxes this when Y is prime, guaranteeing both lossless-join and dependency-preserving decomposition.', TRUE, $2)
       RETURNING id`,
      [q1.rows[0].id, teacherId]
    );
    await client.query(`UPDATE questions SET accepted_answer_id = $1 WHERE id = $2`, [a1.rows[0].id, q1.rows[0].id]);
    await client.query(`INSERT INTO answer_votes (answer_id, user_id, value) VALUES ($1, $2, 1), ($1, $3, 1)`, [a1.rows[0].id, student1Id, student2Id]);

    await client.query(
      `INSERT INTO questions (author_id, subject_tag, course_code, title, body)
       VALUES ($1,'DSA','CS-302','Best way to handle negative cycles when explaining Bellman-Ford vs Dijkstra in viva?','Looking for a crisp 2-minute intuition and example graph to explain why Dijkstra fails on negative edges.')`,
      [student2Id]
    );

    // 3. Study Groups
    const g1 = await client.query<{ id: string }>(
      `INSERT INTO study_groups (creator_id, name, subject_tag, description, join_policy, max_members, meeting_location)
       VALUES ($1,'GATE 2027 CSE Core Prep','GATE & Core CS','Daily 45-minute problem solving on OS, DBMS, CN, and TOC. Notes and PYQ sheets pinned weekly.','OPEN',40,'Central Library Room 2B / Discord')
       RETURNING id`,
      [student1Id]
    );
    await client.query(
      `INSERT INTO study_group_members (group_id, user_id, member_role, status)
       VALUES ($1,$2,'OWNER','ACTIVE'), ($1,$3,'MEMBER','ACTIVE')`,
      [g1.rows[0].id, student1Id, student2Id]
    );
    await client.query(
      `INSERT INTO study_group_messages (group_id, author_id, body, is_pinned)
       VALUES ($1,$2,'Welcome! This week we are covering Virtual Memory & Page Replacement PYQs. Meet Thursday at 5 PM.',TRUE)`,
      [g1.rows[0].id, student1Id]
    );

    const g2 = await client.query<{ id: string }>(
      `INSERT INTO study_groups (creator_id, name, subject_tag, description, join_policy, max_members, meeting_location)
       VALUES ($1,'Spring & Next.js Full-Stack Circle','Web Engineering','Peer code reviews, API security workshops, and placement project clinics.', 'APPROVAL', 25, 'CSE Lab 3')
       RETURNING id`,
      [teacherId]
    );
    await client.query(
      `INSERT INTO study_group_members (group_id, user_id, member_role, status)
       VALUES ($1,$2,'OWNER','ACTIVE')`,
      [g2.rows[0].id, teacherId]
    );

    // 4. Hackathon Teammate Finder
    await client.query(
      `INSERT INTO hackathon_teams (owner_id, hackathon_name, project_idea, mode, needed_roles, needed_skills, total_slots, open_slots, deadline)
       VALUES ($1,'Campus HackFest 2027','AI-assisted lab equipment booking & maintenance predictor for college labs','OFFLINE', ARRAY['UI/UX Designer','ML / Python'], ARRAY['Figma','FastAPI','PyTorch'], 4, 2, CURRENT_DATE + INTERVAL '21 days')`,
      [student1Id]
    );
    await client.query(
      `INSERT INTO hackathon_teams (owner_id, hackathon_name, project_idea, mode, needed_roles, needed_skills, total_slots, open_slots, deadline)
       VALUES ($1,'BuildWithIndia Online','Accessibility-first lecture note summarizer for regional language students','ONLINE', ARRAY['Backend Dev','Frontend Dev'], ARRAY['Next.js','Postgres','TypeScript'], 3, 2, CURRENT_DATE + INTERVAL '14 days')`,
      [student2Id]
    );

    // 5. College Clubs
    const c1 = await client.query<{ id: string }>(
      `INSERT INTO clubs (slug, name, category, description, faculty_advisor, lead_user_id, approved, created_by)
       VALUES ('coding-club','SPNREC Coding & Open Source Club','Technical','Weekly DSA sprints, weekend hackathons, Git/Linux bootcamps, and campus open-source projects.','Prof. Neha Sharma', $1, TRUE, $2)
       RETURNING id`,
      [student1Id, modId]
    );
    const c2 = await client.query<{ id: string }>(
      `INSERT INTO clubs (slug, name, category, description, faculty_advisor, lead_user_id, approved, created_by)
       VALUES ('robotics-iot','Robotics & IoT Society','Hardware','Hands-on PCB design, autonomous bots, drone workshops, and national robotics competitions.','Prof. Neha Sharma', $1, TRUE, $2)
       RETURNING id`,
      [student2Id, modId]
    );
    await client.query(
      `INSERT INTO clubs (slug, name, category, description, faculty_advisor, approved, created_by)
       VALUES ('ecell-startup','E-Cell & Entrepreneurship Guild','Innovation','Founder talks, campus pitch nights, and startup mentorship for student builders.','Prof. Neha Sharma', TRUE, $1)`,
      [modId]
    );

    await client.query(
      `INSERT INTO club_followers (club_id, user_id, club_role)
       VALUES ($1,$2,'LEAD'), ($1,$3,'FOLLOWER'), ($4,$3,'LEAD')`,
      [c1.rows[0].id, student1Id, student2Id, c2.rows[0].id]
    );
    await client.query(
      `INSERT INTO club_posts (club_id, author_id, title, body, event_date, event_location)
       VALUES ($1,$2,'Winter Hackathon Kickoff & Team Mixer','Bring your ideas or join an existing squad! Mentors from senior batches and faculty advisors will review problem statements.', NOW() + INTERVAL '5 days', 'Main Seminar Hall')`,
      [c1.rows[0].id, student1Id]
    );
  });
}
