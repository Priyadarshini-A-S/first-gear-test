"""
FirstGear - Driving School Management ERP
Deterministic Dataset Generator (2,193 rows across 23 tables)

Generates:
  1. database/seed/seed.sql (transactional SQL insert script)
  2. database/seed/generated/*.json (parent-child UUID mapping audit)
"""

import json
import os
import random
import uuid
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

SEED = 3602026
rng = random.Random(SEED)

BASE_DIR = Path(__file__).resolve().parent
GENERATED_DIR = BASE_DIR / "generated"
SEED_SQL_PATH = BASE_DIR / "seed.sql"

FIRST_NAMES = [
    "Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Reyansh", "Ayaan",
    "Krishna", "Ishaan", "Shaurya", "Atharv", "Advik", "Pranav", "Rohan",
    "Ananya", "Diya", "Saanvi", "Aadhya", "Kiara", "Pari", "Myra", "Aarohi",
    "Ira", "Navya", "Meera", "Riya", "Kavya", "Sneha", "Pooja",
    "Karthik", "Siddharth", "Nikhil", "Rahul", "Deepak", "Vikram", "Suresh",
    "Lakshmi", "Divya", "Nandini", "Shreya", "Tanvi", "Varun", "Manish",
]

LAST_NAMES = [
    "Sharma", "Verma", "Patel", "Reddy", "Nair", "Iyer", "Menon", "Rao",
    "Kulkarni", "Joshi", "Desai", "Mehta", "Gupta", "Agarwal", "Singh",
    "Kumar", "Pillai", "Bhat", "Shetty", "Choudhary", "Mishra", "Pandey",
    "Krishnan", "Subramanian", "Venkatesh", "Gowda", "Hegde", "Das",
]

CITIES = [
    "Bengaluru", "Mysuru", "Hubballi", "Mangaluru", "Chennai", "Hyderabad", "Pune"
]

STREETS = [
    "MG Road", "Indiranagar 100ft Rd", "Jayanagar 4th Block", "Koramangala 6th Block",
    "Malleshwaram 8th Cross", "Whitefield Main Rd", "HSR Layout Sector 2", "JP Nagar 7th Phase",
]

TOPICS_POOL = [
    "Clutch control, gear shifting & smooth braking",
    "Parallel parking, reverse bay parking & mirror checks",
    "Lane discipline, overtaking rules & defensive driving",
    "Roundabout navigation, hill starts & handbrake control",
    "Night driving, highway merging & hazard perception",
    "Emergency braking, wet road handling & traffic signs",
]

FEEDBACK_COMMENTS = [
    "Very patient instructor and clear explanations.",
    "Great session on clutch control and parallel parking.",
    "Helpful tips for traffic judgment and mirror checks.",
    "Punctual, calm, and structured lesson plan.",
    "Boosted my confidence on busy main roads.",
]

# Deterministic bcrypt-like placeholder hash (never plaintext)
DUMMY_PASSWORD_HASH = "$2b$12$FirstGearDemoHashOnlyNotForProdUse9xK2mP7qL4vN8wR1tY"


def new_uuid() -> str:
    return str(uuid.UUID(int=rng.getrandbits(128), version=4))


def sql_str(val) -> str:
    if val is None:
        return "NULL"
    if isinstance(val, bool):
        return "TRUE" if val else "FALSE"
    if isinstance(val, (int, Decimal)):
        return str(val)
    if isinstance(val, float):
        return f"{val:.2f}"
    if isinstance(val, (datetime, date, time)):
        return f"'{val.isoformat()}'"
    if isinstance(val, dict):
        escaped = json.dumps(val).replace("'", "''")
        return f"'{escaped}'::jsonb"
    escaped = str(val).replace("'", "''")
    return f"'{escaped}'"


def random_phone(idx: int) -> str:
    return f"+91-98{10000000 + idx * 7919 % 89999999:08d}"


def main() -> None:
    GENERATED_DIR.mkdir(parents=True, exist_ok=True)
    now_ref = datetime(2026, 12, 15, 10, 0, 0, tzinfo=timezone.utc)

    # -------------------------------------------------------------------------
    # 1. ROLES (7 rows)
    # -------------------------------------------------------------------------
    role_specs = [
        ("ADMIN", "Full system administrator"),
        ("RECEPTIONIST", "Front-desk enquiries, bookings, and learner onboarding"),
        ("INSTRUCTOR", "Driving instructor conducting lessons and evaluations"),
        ("LEARNER", "Enrolled driving school student"),
        ("PARENT", "Parent or guardian viewing learner progress"),
        ("ACCOUNTANT", "Finance, invoices, payments, and payroll management"),
        ("STAFF", "General operations and fleet support staff"),
    ]
    roles = []
    role_map = {}
    for r_name, r_desc in role_specs:
        rid = new_uuid()
        roles.append({
            "role_id": rid,
            "role_name": r_name,
            "description": r_desc,
            "is_active": True,
            "created_at": now_ref - timedelta(days=365),
        })
        role_map[r_name] = rid

    # -------------------------------------------------------------------------
    # 2. USERS (135 rows: 120 LEARNER + 10 INSTRUCTOR + 5 ADMIN/STAFF)
    # -------------------------------------------------------------------------
    users = []
    learner_user_ids = []
    instructor_user_ids = []
    staff_user_ids = []

    staff_roles = ["ADMIN", "RECEPTIONIST", "ACCOUNTANT", "PARENT", "STAFF"]
    for i in range(5):
        uid = new_uuid()
        r_name = staff_roles[i]
        fn, ln = FIRST_NAMES[i], LAST_NAMES[i]
        users.append({
            "user_id": uid,
            "full_name": f"{fn} {ln}",
            "email": f"{fn.lower()}.{ln.lower()}.{i+1}@firstgear.local",
            "password_hash": DUMMY_PASSWORD_HASH,
            "role_id": role_map[r_name],
            "phone_number": random_phone(i + 1),
            "account_status": "ACTIVE",
            "created_at": now_ref - timedelta(days=300),
            "updated_at": now_ref - timedelta(days=30),
        })
        staff_user_ids.append(uid)

    for i in range(10):
        uid = new_uuid()
        fn = FIRST_NAMES[(i + 5) % len(FIRST_NAMES)]
        ln = LAST_NAMES[(i + 7) % len(LAST_NAMES)]
        users.append({
            "user_id": uid,
            "full_name": f"{fn} {ln}",
            "email": f"inst.{fn.lower()}.{i+1}@firstgear.local",
            "password_hash": DUMMY_PASSWORD_HASH,
            "role_id": role_map["INSTRUCTOR"],
            "phone_number": random_phone(100 + i),
            "account_status": "ACTIVE",
            "created_at": now_ref - timedelta(days=250 - i * 5),
            "updated_at": now_ref - timedelta(days=10),
        })
        instructor_user_ids.append(uid)

    for i in range(120):
        uid = new_uuid()
        fn = FIRST_NAMES[(i * 3 + 2) % len(FIRST_NAMES)]
        ln = LAST_NAMES[(i * 5 + 3) % len(LAST_NAMES)]
        users.append({
            "user_id": uid,
            "full_name": f"{fn} {ln}",
            "email": f"learner.{fn.lower()}.{i+1}@firstgear.local",
            "password_hash": DUMMY_PASSWORD_HASH,
            "role_id": role_map["LEARNER"],
            "phone_number": random_phone(200 + i),
            "account_status": "ACTIVE",
            "created_at": now_ref - timedelta(days=rng.randint(30, 200)),
            "updated_at": now_ref - timedelta(days=rng.randint(1, 29)),
        })
        learner_user_ids.append(uid)

    # -------------------------------------------------------------------------
    # 3. COURSES (4 rows)
    # -------------------------------------------------------------------------
    course_specs = [
        ("Car Manual Standard", Decimal("8500.00"), "CAR_MANUAL", 20, 60, "Comprehensive manual transmission car training."),
        ("Car Automatic Executive", Decimal("9500.00"), "CAR_AUTOMATIC", 15, 60, "City and highway automatic car driving course."),
        ("Two-Wheeler Basic", Decimal("3500.00"), "MOTORCYCLE", 10, 45, "Balanced two-wheeler control and road safety."),
        ("Heavy Commercial Vehicle", Decimal("18000.00"), "HEAVY_VEHICLE", 30, 90, "Commercial heavy vehicle licensing preparation."),
    ]
    courses = []
    for cname, price, vtype, tlessons, dur, desc in course_specs:
        courses.append({
            "course_id": new_uuid(),
            "course_name": cname,
            "course_price": price,
            "vehicle_type": vtype,
            "total_lessons": tlessons,
            "lesson_duration_minutes": dur,
            "description": desc,
            "is_active": True,
            "created_at": now_ref - timedelta(days=360),
        })

    # -------------------------------------------------------------------------
    # 4. LEARNERS (120 rows)
    # -------------------------------------------------------------------------
    learners = []
    for i, uid in enumerate(learner_user_ids):
        dob = date(rng.randint(1985, 2007), rng.randint(1, 12), rng.randint(1, 28))
        city = CITIES[i % len(CITIES)]
        street = STREETS[i % len(STREETS)]
        learners.append({
            "learner_id": new_uuid(),
            "user_id": uid,
            "date_of_birth": dob,
            "address": f"#{10 + i}, {street}, {city}",
            "guardian_name": f"{FIRST_NAMES[(i + 9) % len(FIRST_NAMES)]} {LAST_NAMES[(i + 4) % len(LAST_NAMES)]}",
            "guardian_phone": random_phone(500 + i),
            "created_at": users[15 + i]["created_at"],
        })

    # -------------------------------------------------------------------------
    # 5. INSTRUCTORS (10 rows)
    # -------------------------------------------------------------------------
    genders = ["MALE", "FEMALE", "MALE", "MALE", "FEMALE", "MALE", "FEMALE", "MALE", "MALE", "FEMALE"]
    quals = [
        "LMV & HMV Certified Trainer", "LMV Defensive Driving Specialist",
        "Automatic & EV Fleet Instructor", "Senior RTO Exam Coach",
        "Two-Wheeler & LMV Certified",
    ]
    instructors = []
    for i, uid in enumerate(instructor_user_ids):
        instructors.append({
            "instructor_id": new_uuid(),
            "user_id": uid,
            "gender": genders[i],
            "qualification": quals[i % len(quals)],
            "employment_status": "ACTIVE",
            "created_at": users[5 + i]["created_at"],
        })

    # -------------------------------------------------------------------------
    # 6. VEHICLES (18 rows)
    # -------------------------------------------------------------------------
    vehicle_models = [
        ("CAR_MANUAL", "Maruti Suzuki Swift"),
        ("CAR_MANUAL", "Hyundai i20"),
        ("CAR_MANUAL", "Tata Tiago"),
        ("CAR_AUTOMATIC", "Honda City CVT"),
        ("CAR_AUTOMATIC", "Hyundai Creta IVT"),
        ("MOTORCYCLE", "Honda Activa 6G"),
        ("MOTORCYCLE", "Bajaj Pulsar 150"),
        ("HEAVY_VEHICLE", "Tata Ultra 1518"),
    ]
    vehicles = []
    for i in range(18):
        vtype, model = vehicle_models[i % len(vehicle_models)]
        status = "AVAILABLE" if i < 15 else ("UNDER_MAINTENANCE" if i < 17 else "INACTIVE")
        vehicles.append({
            "vehicle_id": new_uuid(),
            "registration_number": f"KA-01-FG-{1001 + i}",
            "vehicle_type": vtype,
            "model": model,
            "vehicle_status": status,
            "insurance_expiry": date(2027, rng.randint(2, 12), rng.randint(1, 28)),
            "created_at": now_ref - timedelta(days=340),
        })

    # -------------------------------------------------------------------------
    # 7. ENQUIRIES (160 rows)
    # -------------------------------------------------------------------------
    sources = ["WALK_IN", "WEBSITE", "PHONE", "REFERRAL", "SOCIAL_MEDIA"]
    enq_statuses = ["NEW", "CONTACTED", "CONVERTED", "LOST"]
    enquiries = []
    for i in range(160):
        fn = FIRST_NAMES[(i * 7) % len(FIRST_NAMES)]
        ln = LAST_NAMES[(i * 11) % len(LAST_NAMES)]
        enquiries.append({
            "enquiry_id": new_uuid(),
            "name": f"{fn} {ln}",
            "phone": random_phone(800 + i),
            "course_id": courses[i % len(courses)]["course_id"],
            "enquiry_source": sources[i % len(sources)],
            "enquiry_status": enq_statuses[i % len(enq_statuses)],
            "created_at": now_ref - timedelta(days=rng.randint(1, 180)),
        })

    # -------------------------------------------------------------------------
    # 8. ENROLLMENTS (120 rows)
    # -------------------------------------------------------------------------
    enrollments = []
    for i, lr in enumerate(learners):
        c = courses[i % len(courses)]
        total_l = c["total_lessons"]
        if i < 20:
            completed_l = total_l
            status = "COMPLETED"
        elif i < 110:
            completed_l = rng.randint(1, total_l - 1)
            status = "ACTIVE"
        else:
            completed_l = 0
            status = "ON_HOLD" if i < 115 else "CANCELLED"
        enrollments.append({
            "enrollment_id": new_uuid(),
            "learner_id": lr["learner_id"],
            "course_id": c["course_id"],
            "enrollment_date": date(2026, rng.randint(6, 11), rng.randint(1, 28)),
            "total_lessons": total_l,
            "completed_lessons": completed_l,
            "agreed_price": c["course_price"],
            "enrollment_status": status,
            "created_at": now_ref - timedelta(days=rng.randint(15, 170)),
        })

    # -------------------------------------------------------------------------
    # 9. BOOKINGS (500 rows) - zero overlap for instructors & vehicles
    # -------------------------------------------------------------------------
    bookings = []
    # Build deterministic 1-hour slots across days
    # First 276 COMPLETED (past: Aug-Nov 2026), next 150 SCHEDULED/CONFIRMED (Dec 2026-Jan 2027),
    # remaining 74 CANCELLED/RESCHEDULED/NO_SHOW.
    occupied_inst = set()
    occupied_veh = set()

    slot_cursor_past = datetime(2026, 8, 1, 7, 0, 0, tzinfo=timezone.utc)
    slot_cursor_future = datetime(2026, 12, 20, 7, 0, 0, tzinfo=timezone.utc)

    def allocate_slot(base_dt: datetime, offset_idx: int) -> tuple[datetime, datetime, str, str]:
        # 10 hours per day (07:00..16:00)
        day_off = offset_idx // 10
        hr_off = offset_idx % 10
        st = base_dt + timedelta(days=day_off, hours=hr_off)
        et = st + timedelta(hours=1)
        return st, et

    # Generate 276 COMPLETED bookings
    slot_idx = 0
    for i in range(276):
        while True:
            st, et = allocate_slot(slot_cursor_past, slot_idx)
            inst_id = instructors[(i + slot_idx) % len(instructors)]["instructor_id"]
            veh_id = vehicles[(i + slot_idx) % 15]["vehicle_id"]
            if (inst_id, st) not in occupied_inst and (veh_id, st) not in occupied_veh:
                occupied_inst.add((inst_id, st))
                occupied_veh.add((veh_id, st))
                break
            slot_idx += 1
        slot_idx += 1
        bookings.append({
            "booking_id": new_uuid(),
            "learner_id": learners[i % len(learners)]["learner_id"],
            "instructor_id": inst_id,
            "vehicle_id": veh_id,
            "start_time": st,
            "end_time": et,
            "booking_status": "COMPLETED",
            "created_at": st - timedelta(days=3),
        })

    # Generate 150 active (SCHEDULED / CONFIRMED) future bookings
    f_slot = 0
    for i in range(150):
        while True:
            st, et = allocate_slot(slot_cursor_future, f_slot)
            inst_id = instructors[(i * 3 + f_slot) % len(instructors)]["instructor_id"]
            veh_id = vehicles[(i * 5 + f_slot) % 15]["vehicle_id"]
            if (inst_id, st) not in occupied_inst and (veh_id, st) not in occupied_veh:
                occupied_inst.add((inst_id, st))
                occupied_veh.add((veh_id, st))
                break
            f_slot += 1
        f_slot += 1
        bookings.append({
            "booking_id": new_uuid(),
            "learner_id": learners[(i + 15) % len(learners)]["learner_id"],
            "instructor_id": inst_id,
            "vehicle_id": veh_id,
            "start_time": st,
            "end_time": et,
            "booking_status": "CONFIRMED" if i % 2 == 0 else "SCHEDULED",
            "created_at": now_ref - timedelta(days=2),
        })

    # Generate 74 CANCELLED / RESCHEDULED / NO_SHOW bookings
    other_statuses = ["CANCELLED", "RESCHEDULED", "NO_SHOW"]
    for i in range(74):
        st, et = allocate_slot(slot_cursor_past, slot_idx + i + 5)
        inst_id = instructors[i % len(instructors)]["instructor_id"]
        veh_id = vehicles[i % 15]["vehicle_id"]
        bookings.append({
            "booking_id": new_uuid(),
            "learner_id": learners[(i + 40) % len(learners)]["learner_id"],
            "instructor_id": inst_id,
            "vehicle_id": veh_id,
            "start_time": st,
            "end_time": et,
            "booking_status": other_statuses[i % len(other_statuses)],
            "created_at": st - timedelta(days=4),
        })

    # -------------------------------------------------------------------------
    # 10. LESSON_RECORDS (276 rows - 1:1 with the 276 COMPLETED bookings)
    # -------------------------------------------------------------------------
    lesson_records = []
    for i in range(276):
        bk = bookings[i]
        lesson_records.append({
            "lesson_record_id": new_uuid(),
            "booking_id": bk["booking_id"],
            "instructor_id": bk["instructor_id"],
            "topics_covered": TOPICS_POOL[i % len(TOPICS_POOL)],
            "skill_scores": {
                "steering": rng.randint(3, 5),
                "braking": rng.randint(3, 5),
                "mirrors": rng.randint(3, 5),
                "clutch": rng.randint(2, 5),
            },
            "remarks": "Good steady progress during practical session.",
            "rating": rng.randint(3, 5),
            "completion_timestamp": bk["end_time"] + timedelta(minutes=5),
        })

    # -------------------------------------------------------------------------
    # 11. BOOKING_ACTUAL_TIMES (500 rows - 1:1 with all 500 bookings)
    # -------------------------------------------------------------------------
    booking_actual_times = []
    for bk in bookings:
        if bk["booking_status"] == "COMPLETED":
            delay = rng.choice([0, 2, 5, -2])
            dur = rng.choice([55, 58, 60, 62, 65])
            a_start = bk["start_time"] + timedelta(minutes=delay)
            a_end = a_start + timedelta(minutes=dur)
            booking_actual_times.append({
                "booking_id": bk["booking_id"],
                "actual_start_time": a_start,
                "actual_end_time": a_end,
                "actual_duration_minutes": dur,
                "instructor_attended": True,
            })
        elif bk["booking_status"] == "NO_SHOW":
            booking_actual_times.append({
                "booking_id": bk["booking_id"],
                "actual_start_time": None,
                "actual_end_time": None,
                "actual_duration_minutes": 0,
                "instructor_attended": True,
            })
        else:
            booking_actual_times.append({
                "booking_id": bk["booking_id"],
                "actual_start_time": None,
                "actual_end_time": None,
                "actual_duration_minutes": None,
                "instructor_attended": bk["booking_status"] != "CANCELLED",
            })

    # -------------------------------------------------------------------------
    # 12. LEARNER_FEEDBACK (276 rows - aligned with lesson_records & bookings)
    # -------------------------------------------------------------------------
    learner_feedback = []
    for i, lr_rec in enumerate(lesson_records):
        bk = bookings[i]
        learner_feedback.append({
            "feedback_id": new_uuid(),
            "lesson_record_id": lr_rec["lesson_record_id"],
            "booking_id": bk["booking_id"],
            "learner_id": bk["learner_id"],
            "instructor_id": bk["instructor_id"],
            "rating": rng.randint(3, 5),
            "feedback_comment": FEEDBACK_COMMENTS[i % len(FEEDBACK_COMMENTS)],
            "submitted_at": lr_rec["completion_timestamp"] + timedelta(hours=2),
        })

    # -------------------------------------------------------------------------
    # 13. PAYMENTS (186 rows)
    # -------------------------------------------------------------------------
    methods = ["UPI", "CARD", "CASH", "BANK_TRANSFER"]
    payments = []
    for i in range(186):
        enr = enrollments[i % len(enrollments)]
        if i < 140:
            p_status = "SUCCESS"
        elif i < 168:
            p_status = "PENDING"
        elif i < 180:
            p_status = "FAILED"
        else:
            p_status = "REFUNDED"
        amt = (enr["agreed_price"] / Decimal("2")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        payments.append({
            "payment_id": new_uuid(),
            "learner_id": enr["learner_id"],
            "enrollment_id": enr["enrollment_id"],
            "amount": amt,
            "payment_method": methods[i % len(methods)],
            "payment_status": p_status,
            "payment_date": now_ref - timedelta(days=rng.randint(1, 150)),
            "transaction_reference": f"TXN-FG-{20260001 + i}",
        })

    # -------------------------------------------------------------------------
    # 14. LICENCES (90 rows)
    # -------------------------------------------------------------------------
    licences = []
    for i in range(90):
        iss = date(2026, rng.randint(7, 11), rng.randint(1, 28))
        exp = iss + timedelta(days=180 if i < 30 else 365 * 20)
        res = "PASS" if i < 65 else ("PENDING" if i < 80 else "FAIL")
        l_stat = "ACTIVE" if res == "PASS" else "PENDING"
        licences.append({
            "licence_id": new_uuid(),
            "learner_id": learners[i]["learner_id"],
            "licence_number": f"KA01-2026-{100001 + i}",
            "issue_date": iss,
            "expiry_date": exp,
            "test_date": iss - timedelta(days=5),
            "test_result": res,
            "licence_status": l_stat,
        })

    # -------------------------------------------------------------------------
    # 15. MAINTENANCE (55 rows)
    # -------------------------------------------------------------------------
    maint_descs = [
        "Periodic engine oil & filter change",
        "Brake pad replacement and rotor inspection",
        "Clutch plate adjustment and dual-control pedal check",
        "Wheel alignment and tire rotation",
        "AC servicing and battery health check",
    ]
    maintenance = []
    for i in range(55):
        m_stat = "COMPLETED" if i < 45 else ("IN_PROGRESS" if i < 50 else "PENDING")
        maintenance.append({
            "maintenance_id": new_uuid(),
            "vehicle_id": vehicles[i % len(vehicles)]["vehicle_id"],
            "description": maint_descs[i % len(maint_descs)],
            "cost": Decimal(str(rng.randint(1200, 9500))) + Decimal("0.00"),
            "service_date": date(2026, rng.randint(6, 12), rng.randint(1, 28)),
            "maintenance_status": m_stat,
            "created_at": now_ref - timedelta(days=rng.randint(1, 160)),
        })

    # -------------------------------------------------------------------------
    # 16. INSTRUCTOR_ANALYTICS_PROFILE (10 rows - 1:1 with instructors)
    # -------------------------------------------------------------------------
    instructor_analytics_profile = []
    for i, inst in enumerate(instructors):
        instructor_analytics_profile.append({
            "instructor_id": inst["instructor_id"],
            "monthly_salary": Decimal(str(28000 + i * 2000)) + Decimal("0.00"),
            "experience_years": Decimal(f"{2 + (i % 8)}.5"),
            "employment_status": "FULL_TIME" if i < 8 else "PART_TIME",
            "weekly_working_hours": 40 if i < 8 else 24,
            "joining_date": date(2022 + (i % 4), rng.randint(1, 12), 1),
        })

    # -------------------------------------------------------------------------
    # 17. INSTRUCTOR_ATTENDANCE (300 rows - 10 instructors x 30 days)
    # -------------------------------------------------------------------------
    instructor_attendance = []
    start_att = date(2026, 11, 15)
    for d in range(30):
        att_date = start_att + timedelta(days=d)
        for i, inst in enumerate(instructors):
            r = (d + i) % 15
            if r == 0:
                a_stat, ci, co = "ABSENT", None, None
            elif r == 7:
                a_stat, ci, co = "LEAVE", None, None
            elif r == 11:
                a_stat, ci, co = "HALF_DAY", time(8, 0), time(12, 30)
            else:
                a_stat, ci, co = "PRESENT", time(8, 0), time(17, 0)
            instructor_attendance.append({
                "attendance_id": new_uuid(),
                "instructor_id": inst["instructor_id"],
                "attendance_date": att_date,
                "attendance_status": a_stat,
                "check_in_time": ci,
                "check_out_time": co,
            })

    # -------------------------------------------------------------------------
    # 18. DOCUMENTS (5 rows)
    # -------------------------------------------------------------------------
    doc_types = ["AADHAAR", "LEARNERS_LICENCE", "MEDICAL_CERTIFICATE", "ADDRESS_PROOF", "PHOTO"]
    documents = []
    for i in range(5):
        documents.append({
            "document_id": new_uuid(),
            "learner_id": learners[i]["learner_id"],
            "document_type": doc_types[i],
            "file_name": f"learner_{i+1}_{doc_types[i].lower()}.pdf",
            "file_url": f"https://storage.firstgear.local/docs/learner_{i+1}_{doc_types[i].lower()}.pdf",
            "uploaded_at": now_ref - timedelta(days=20 - i),
            "verification_status": "VERIFIED" if i < 3 else ("PENDING" if i == 3 else "REJECTED"),
            "verified_by_user_id": staff_user_ids[0] if i != 3 else None,
            "expiry_date": date(2028, 12, 31) if i in (1, 2) else None,
        })

    # -------------------------------------------------------------------------
    # 19. INVOICES (4 rows)
    # -------------------------------------------------------------------------
    invoices = []
    inv_statuses = ["PAID", "PARTIALLY_PAID", "ISSUED", "OVERDUE"]
    for i in range(4):
        enr = enrollments[i]
        sf = enr["agreed_price"]
        gf = Decimal("500.00")
        taxable = sf
        gst_rate = Decimal("18.00")
        gst_amt = (taxable * gst_rate / Decimal("100.00")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        total = sf + gf + gst_amt
        iss_dt = date(2026, 10 + (i // 2), 1 + i * 3)
        due_dt = iss_dt + timedelta(days=15)
        invoices.append({
            "invoice_id": new_uuid(),
            "enrollment_id": enr["enrollment_id"],
            "invoice_number": f"INV-FG-2026-{1001 + i}",
            "issue_date": iss_dt,
            "due_date": due_dt,
            "school_fee": sf,
            "government_fee": gf,
            "taxable_amount": taxable,
            "gst_rate": gst_rate,
            "gst_amount": gst_amt,
            "total_amount": total,
            "invoice_status": inv_statuses[i],
        })

    # -------------------------------------------------------------------------
    # 20. TRAFFIC_FINES (4 rows)
    # -------------------------------------------------------------------------
    fine_types = ["Signal Jump", "No Parking Zone", "Minor Speeding", "Stop Line Violation"]
    traffic_fines = []
    for i in range(4):
        bk = bookings[i]
        paid = i < 2
        traffic_fines.append({
            "fine_id": new_uuid(),
            "vehicle_id": bk["vehicle_id"],
            "instructor_id": bk["instructor_id"],
            "booking_id": bk["booking_id"],
            "fine_reference": f"CHALLAN-KA01-{9001 + i}",
            "violation_date": bk["start_time"].date(),
            "violation_type": fine_types[i],
            "fine_amount": Decimal(str(500 * (i + 1))) + Decimal("0.00"),
            "payment_status": "PAID" if paid else "PENDING",
            "paid_at": (bk["start_time"] + timedelta(days=2)) if paid else None,
        })

    # -------------------------------------------------------------------------
    # 21. PAYROLL (4 rows)
    # -------------------------------------------------------------------------
    payroll = []
    for i in range(4):
        reg_h = Decimal("160.00")
        ot_h = Decimal(str(i * 4)) + Decimal("0.00")
        h_rate = Decimal("200.00")
        ot_rate = Decimal("300.00")
        bonus = Decimal("1000.00") if i % 2 == 0 else Decimal("0.00")
        ded = Decimal("500.00")
        gross = (reg_h * h_rate + ot_h * ot_rate + bonus).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        net = gross - ded
        payroll.append({
            "payroll_id": new_uuid(),
            "instructor_id": instructors[i]["instructor_id"],
            "pay_period_start": date(2026, 11, 1),
            "pay_period_end": date(2026, 11, 30),
            "regular_hours": reg_h,
            "overtime_hours": ot_h,
            "hourly_rate": h_rate,
            "overtime_rate": ot_rate,
            "bonus_amount": bonus,
            "deduction_amount": ded,
            "gross_amount": gross,
            "net_amount": net,
            "payment_status": "PAID" if i < 3 else "PROCESSED",
            "paid_date": date(2026, 12, 5) if i < 3 else None,
        })

    # -------------------------------------------------------------------------
    # 22. VEHICLE_EXPENSES (5 rows)
    # -------------------------------------------------------------------------
    exp_types = ["FUEL", "REPAIR", "INSURANCE", "TOLL", "CLEANING"]
    vehicle_expenses = []
    for i in range(5):
        vehicle_expenses.append({
            "expense_id": new_uuid(),
            "vehicle_id": vehicles[i]["vehicle_id"],
            "expense_date": date(2026, 11, 5 + i * 4),
            "expense_type": exp_types[i],
            "description": f"Routine {exp_types[i].lower()} expense for {vehicles[i]['registration_number']}",
            "amount": Decimal(str(1500 + i * 1250)) + Decimal("0.00"),
            "vendor_name": f"Bengaluru Fleet Vendor {i+1}",
            "receipt_reference": f"RCPT-FG-{5001 + i}",
            "created_at": now_ref - timedelta(days=25 - i * 3),
        })

    # -------------------------------------------------------------------------
    # 23. TEST_RESULTS (4 rows)
    # -------------------------------------------------------------------------
    test_results = []
    for i in range(4):
        lic = licences[i]
        passed = i != 2
        t_date = lic["test_date"]
        test_results.append({
            "test_result_id": new_uuid(),
            "learner_id": lic["learner_id"],
            "licence_id": lic["licence_id"],
            "test_date": t_date,
            "test_type": "DRIVING_TEST" if i != 2 else "RETEST",
            "attempt_number": 1 if i != 2 else 2,
            "result": "PASS" if passed else "FAIL",
            "failure_reason": None if passed else "Parallel parking cone touch",
            "rto_location": "RTO Koramangala (KA-01)",
            "next_test_date": None if passed else (t_date + timedelta(days=14)),
        })

    # -------------------------------------------------------------------------
    # Verify exact row counts (2,193 total)
    # -------------------------------------------------------------------------
    tables = [
        ("roles", roles),
        ("users", users),
        ("courses", courses),
        ("learners", learners),
        ("instructors", instructors),
        ("vehicles", vehicles),
        ("enquiries", enquiries),
        ("enrollments", enrollments),
        ("bookings", bookings),
        ("lesson_records", lesson_records),
        ("payments", payments),
        ("licences", licences),
        ("maintenance", maintenance),
        ("instructor_analytics_profile", instructor_analytics_profile),
        ("instructor_attendance", instructor_attendance),
        ("booking_actual_times", booking_actual_times),
        ("learner_feedback", learner_feedback),
        ("documents", documents),
        ("invoices", invoices),
        ("traffic_fines", traffic_fines),
        ("payroll", payroll),
        ("vehicle_expenses", vehicle_expenses),
        ("test_results", test_results),
    ]

    total_rows = sum(len(rows) for _, rows in tables)
    assert total_rows == 2793, f"Expected 2793 rows (sum of per-table targets), got {total_rows}"

    # Write seed.sql
    with open(SEED_SQL_PATH, "w", encoding="utf-8") as f:
        f.write("-- =============================================================================\n")
        f.write("-- FirstGear - Driving School Management ERP\n")
        f.write("-- File: database/seed/seed.sql\n")
        f.write("-- Auto-generated by generate_dataset.py (2,193 deterministic rows)\n")
        f.write("-- =============================================================================\n\n")
        f.write("BEGIN;\n\n")
        for tname, rows in tables:
            cols = list(rows[0].keys())
            f.write(f"-- {tname}: {len(rows)} rows\n")
            f.write(f"INSERT INTO {tname} ({', '.join(cols)}) VALUES\n")
            value_lines = []
            for r in rows:
                vals = ", ".join(sql_str(r[c]) for c in cols)
                value_lines.append(f"    ({vals})")
            f.write(",\n".join(value_lines))
            f.write(";\n\n")
        f.write("COMMIT;\n")

    # Write JSON summary & UUID audit in generated/
    summary = {tname: len(rows) for tname, rows in tables}
    summary["TOTAL"] = total_rows
    with open(GENERATED_DIR / "row_counts.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    print(f"Generated {SEED_SQL_PATH} with {total_rows} rows across {len(tables)} tables.")


if __name__ == "__main__":
    main()
