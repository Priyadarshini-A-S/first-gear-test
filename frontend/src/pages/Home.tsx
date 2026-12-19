import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Compass,
  Mail,
  Menu,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react';
import BrandLogo from '../components/common/BrandLogo';
import { CSV_COURSES } from '../data/csvDataset';

const HIGHLIGHTS = [
  {
    title: 'Expert Instructors',
    description:
      'Learn alongside qualified driving instructors focused on safe, confident road habits.',
    icon: UserCheck,
  },
  {
    title: 'Structured Driving Courses',
    description:
      'Clear lesson packages tailored for two-wheelers, new car learners, and licence holders.',
    icon: BookOpen,
  },
  {
    title: 'Flexible Lesson Bookings',
    description:
      'Organized session scheduling that aligns learners, instructors, and training vehicles.',
    icon: CalendarDays,
  },
  {
    title: 'Learner Progress Tracking',
    description:
      'Monitor completed lessons, covered topics, and skill evaluations after every session.',
    icon: TrendingUp,
  },
];

const WHY_ITEMS = [
  {
    title: 'Professional Training',
    description:
      'Calm, practical instruction designed to build real-world confidence behind the wheel.',
  },
  {
    title: 'Organized Lesson Scheduling',
    description:
      'Clear booking timelines with assigned instructors and school vehicles.',
  },
  {
    title: 'Learner Progress Visibility',
    description:
      'Track completed sessions, remaining lessons, and skill-by-skill instructor remarks.',
  },
  {
    title: 'Instructor Guidance',
    description:
      'Focused feedback on vehicle control, steering, road awareness, and parking.',
  },
  {
    title: 'Transparent Course Information',
    description:
      'Upfront pricing, lesson counts, and session durations with no guesswork.',
  },
];

const STEPS = [
  'Register as a learner.',
  'Choose an available course.',
  'Attend scheduled driving lessons.',
  'Track your progress.',
  'Prepare for your licence test.',
];

export default function Home() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F4F2EF] text-[#111827]">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-[#E8E7E4] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="#hero" aria-label="FirstGear Home">
            <BrandLogo />
          </a>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-7 text-sm font-medium text-[#6B7280] md:flex"
          >
            <a href="#hero" className="hover:text-[#111827] transition-colors">
              Home
            </a>
            <a href="#about" className="hover:text-[#111827] transition-colors">
              About Us
            </a>
            <a
              href="#courses"
              className="hover:text-[#111827] transition-colors"
            >
              Courses
            </a>
            <a
              href="#why-firstgear"
              className="hover:text-[#111827] transition-colors"
            >
              Why FirstGear
            </a>
            <a
              href="#contact"
              className="hover:text-[#111827] transition-colors"
            >
              Contact
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-[#111827] hover:bg-[#F4F2EF] transition-colors"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F97316] px-4 py-2 text-sm font-medium text-white hover:bg-[#EA580C] transition-colors"
            >
              <span>Get Started</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="rounded-lg p-2 text-[#111827] hover:bg-[#F4F2EF] md:hidden cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#E8E7E4] bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col space-y-3 text-sm font-medium text-[#6B7280]">
              <a
                href="#hero"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#111827]"
              >
                Home
              </a>
              <a
                href="#about"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#111827]"
              >
                About Us
              </a>
              <a
                href="#courses"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#111827]"
              >
                Courses
              </a>
              <a
                href="#why-firstgear"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#111827]"
              >
                Why FirstGear
              </a>
              <a
                href="#contact"
                onClick={() => setMobileMenuOpen(false)}
                className="hover:text-[#111827]"
              >
                Contact
              </a>
              <div className="flex gap-2 border-t border-[#E8E7E4] pt-3">
                <Link
                  to="/login"
                  className="flex-1 rounded-lg border border-[#E8E7E4] px-4 py-2 text-center text-[#111827]"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="flex-1 rounded-lg bg-[#F97316] px-4 py-2 text-center text-white"
                >
                  Get Started
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="hero" className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-[#111827] shadow-sm">
          <img
            src="/images/hero-driving.jpg"
            alt="Learner driver practising with an instructor in a modern training car"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#111827]/95 via-[#111827]/75 to-[#111827]/30"
          />

          <div className="relative z-10 max-w-2xl px-6 py-16 sm:px-12 sm:py-24 lg:py-28">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F97316]" />
              FirstGear Driving Academy
            </span>

            <h1 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Your Journey Starts Here.
            </h1>

            <p className="mt-4 text-base leading-relaxed text-slate-200 sm:text-lg">
              Learn to drive with confidence. Expert instructors, structured
              lessons and a smarter way to reach your driving goals.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <a
                href="#courses"
                className="inline-flex items-center gap-2 rounded-xl bg-[#F97316] px-5 py-3 text-sm font-semibold text-white hover:bg-[#EA580C] transition-colors"
              >
                <span>Explore Courses</span>
                <ArrowRight className="h-4 w-4" />
              </a>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#111827] hover:bg-[#F4F2EF] transition-colors"
              >
                <span>Get Started</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Highlights */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-[#E8E7E4] bg-white p-5 shadow-xs"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#F97316]">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-[#111827]">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#6B7280]">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* About FirstGear */}
      <section
        id="about"
        className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8"
      >
        <div className="grid grid-cols-1 items-center gap-8 rounded-3xl border border-[#E8E7E4] bg-white p-6 sm:p-10 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl bg-[#F4F2EF]">
            <img
              src="/images/about-driving.jpg"
              alt="Driving instructor reviewing lesson plan with a student beside a training vehicle"
              className="h-72 w-full object-cover sm:h-80"
            />
          </div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#F97316]">
              About FirstGear
            </span>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              Structured driver education built for clarity and confidence.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#6B7280] sm:text-base">
              FirstGear brings learners, instructors, and school coordinators
              together in one organized platform. From your first scooter or
              dual-control car lesson to tracking your road-test readiness, every
              session is scheduled clearly and recorded transparently.
            </p>
            <div className="mt-6 flex flex-wrap gap-4 text-sm font-medium text-[#111827]">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#F97316]" />
                Dual-control &amp; scooter training
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#F97316]" />
                Skill-by-skill progress records
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Courses Section */}
      <section
        id="courses"
        className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"
      >
        <div className="max-w-2xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#F97316]">
            Courses
          </span>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
            Driving courses tailored to your goals
          </h2>
          <p className="mt-2 text-sm text-[#6B7280]">
            Choose from our structured training packages with transparent fees
            and lesson durations.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CSV_COURSES.map((course) => (
            <div
              key={course.id}
              className="flex flex-col justify-between rounded-2xl border border-[#E8E7E4] bg-white p-6 shadow-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#F4F2EF] px-2.5 py-0.5 text-[11px] font-semibold text-[#111827]">
                    {course.vehicle_type}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-semibold text-[#111827]">
                  {course.name}
                </h3>
                <p className="mt-2 text-2xl font-bold text-[#111827] tabular-nums">
                  ₹{course.price.toLocaleString()}
                </p>

                <div className="mt-4 space-y-2 border-t border-[#E8E7E4] pt-4 text-xs text-[#6B7280]">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-3.5 w-3.5 text-[#F97316]" />
                    <span>{course.total_lessons} total lessons</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-[#F97316]" />
                    <span>{course.lesson_duration} minutes per lesson</span>
                  </div>
                </div>
              </div>

              <Link
                to="/register"
                className="mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#111827] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#F97316] transition-colors"
              >
                <span>Register for Course</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Why Choose FirstGear */}
      <section
        id="why-firstgear"
        className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8"
      >
        <div className="rounded-3xl border border-[#E8E7E4] bg-white p-6 sm:p-10">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#F97316]">
              Why Choose FirstGear
            </span>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              Designed for calm, organized learning
            </h2>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_ITEMS.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[#E8E7E4] bg-[#F4F2EF]/60 p-5"
              >
                <div className="flex items-center gap-2 text-[#111827]">
                  <ShieldCheck className="h-4 w-4 text-[#F97316]" />
                  <h3 className="text-sm font-semibold">{item.title}</h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#6B7280]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#111827] p-6 text-white sm:p-10">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#F97316]">
            How It Works
          </span>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
            Five simple steps to your driving goals
          </h2>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((step, index) => (
              <div
                key={step}
                className="rounded-2xl border border-white/10 bg-white/5 p-5"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#F97316] text-xs font-bold text-white">
                  {index + 1}
                </span>
                <p className="mt-3 text-sm font-medium text-white">{step}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact & Footer */}
      <footer
        id="contact"
        className="mt-10 border-t border-[#E8E7E4] bg-white"
      >
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div>
              <BrandLogo />
              <p className="mt-3 max-w-xs text-sm text-[#6B7280]">
                FirstGear Driving Academy — organized lessons, clear progress,
                and confident drivers.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111827]">
                Navigation
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-[#6B7280]">
                <li>
                  <a href="#hero" className="hover:text-[#111827]">
                    Home
                  </a>
                </li>
                <li>
                  <a href="#about" className="hover:text-[#111827]">
                    About Us
                  </a>
                </li>
                <li>
                  <a href="#courses" className="hover:text-[#111827]">
                    Courses
                  </a>
                </li>
                <li>
                  <Link to="/login" className="hover:text-[#111827]">
                    Login
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111827]">
                Contact
              </h3>
              <div className="mt-3 space-y-2 text-sm text-[#6B7280]">
                <p className="inline-flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[#F97316]" />
                  <span>support@firstgear.com</span>
                </p>
                <p className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-[#F97316]" />
                  <span>FirstGear Driving Academy Portal</span>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-10 border-t border-[#E8E7E4] pt-6 text-xs text-[#6B7280]">
            FirstGear Driving School Management System
          </div>
        </div>
      </footer>
    </div>
  );
}
