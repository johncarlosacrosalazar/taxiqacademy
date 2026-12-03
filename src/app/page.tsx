import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ChartNoAxesCombined,
  Check,
  Clock3,
  Code2,
  Palette,
} from "lucide-react";
import { CourseCard } from "@/components/ui";
import { catalog } from "@/server/services";
import styles from "./home.module.css";

export const metadata = {
  title: "Build practical skills online",
  description:
    "Explore free, self-paced courses in development, design, and business.",
};

const paths = [
  {
    category: "Development",
    icon: Code2,
    description: "Get comfortable with code and learn how websites are built.",
    topics: ["Web fundamentals", "Hands-on practice"],
  },
  {
    category: "Design",
    icon: Palette,
    description: "Learn to make clearer, more thoughtful visual decisions.",
    topics: ["Visual design principles", "Practical design exercises"],
  },
  {
    category: "Business",
    icon: ChartNoAxesCombined,
    description: "Turn ideas into plans and learn to organize projects.",
    topics: ["Project planning", "Tools for working with a team"],
  },
];

export default async function Home() {
  const { courses } = await catalog();

  return (
    <div className={styles.home}>
      <section className={styles.hero} aria-labelledby="home-title">
        <div className={styles.frame}>
          <div className={styles.heroCopy}>
            <h1 id="home-title">
              Build practical skills <span>at your own pace</span>
            </h1>
            <p>
              Take free online courses in development, design, and business.
              Preview a lesson, choose a course, and start whenever you’re
              ready.
            </p>
            <div className={styles.actions}>
              <Link href="#learning-paths" className={styles.primary}>
                Find your course <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link href="/courses" className={styles.secondary}>
                View all courses
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className={styles.benefits}>
        <ul className={styles.frame}>
          <li>
            <BookOpen size={20} aria-hidden="true" /> Free online courses
          </li>
          <li>
            <Clock3 size={20} aria-hidden="true" /> Learn on your schedule
          </li>
          <li>
            <Check size={20} aria-hidden="true" /> Track your progress
          </li>
        </ul>
      </div>

      <section
        id="learning-paths"
        className={styles.section}
        aria-labelledby="paths-title"
      >
        <div className={styles.frame}>
          <div className={styles.intro}>
            <h2 id="paths-title">Find a course that fits your goals</h2>
            <p>Choose a subject to see the courses available.</p>
          </div>
          <div className={styles.pathGrid}>
            {paths.map(({ category, icon: Icon, description, topics }) => (
              <article className={styles.path} key={category}>
                <Icon
                  className={styles.pathIcon}
                  size={28}
                  aria-hidden="true"
                />
                <h3>{category}</h3>
                <p>{description}</p>
                <ul>
                  {topics.map((topic) => (
                    <li key={topic}>
                      <Check size={16} aria-hidden="true" /> {topic}
                    </li>
                  ))}
                </ul>
                <Link
                  href={`/courses?category=${category}`}
                  className={styles.secondary}
                >
                  Explore {category.toLowerCase()}{" "}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {courses.length > 0 && (
        <section
          className={`${styles.section} ${styles.catalog}`}
          aria-labelledby="catalog-title"
        >
          <div className={styles.frame}>
            <div className={styles.catalogHeading}>
              <h2 id="catalog-title">Courses you can start today</h2>
              <Link href="/courses" className={styles.secondary}>
                Browse the catalog <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
            <div className="course-grid">
              {courses.slice(0, 3).map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className={styles.teach} aria-labelledby="teach-title">
        <div className={`${styles.frame} ${styles.teachContent}`}>
          <div>
            <h2 id="teach-title">Teach what you know</h2>
            <p>
              Turn your experience into lessons and quizzes for learners on
              TAX IQ ACADEMY.
            </p>
          </div>
          <Link href="/teach" className={styles.primary}>
            Become an instructor <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
