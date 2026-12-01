import React, { useEffect, useRef, useState } from "react";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import {
  FiDownload,
  FiMail,
  FiPause,
  FiPlay,
  FiPlus,
  FiCheck,
} from "react-icons/fi";
import LivingPortrait from "./LivingPortrait";
import {
  profile,
  work,
  projects,
  experience,
  durationSince,
  skills,
} from "../data/portfolio";

const media = (name) => `${process.env.PUBLIC_URL}/art/${name}.webp`;
const aboutText =
  "I build websites that work as well as they look. At Affinco, I bring WordPress development, technical SEO and publishing together — creating fast websites, focused plugins and practical tools that make everyday work a little easier.";
const services = [
  [
    "WordPress websites",
    "From a first page to a busy publishing platform. Custom themes, thoughtful layouts and an editing experience that makes sense.",
  ],
  [
    "Plugins & Gutenberg",
    "Small, focused tools for the way you work. Custom PHP plugins, Gutenberg blocks and useful features without an oversized plugin stack.",
  ],
  [
    "Technical SEO",
    "A solid foundation for being found. Semantic markup, structured data, internal links and content built for people and search engines.",
  ],
  [
    "Speed & performance",
    "Less waiting, more doing. Image optimisation, caching and careful script loading, with Core Web Vitals in mind.",
  ],
  [
    "Care & maintenance",
    "The work that keeps a good site running. Updates, migrations, security hardening and patient troubleshooting.",
  ],
];
function useMotion() {
  const [reduced, setReduced] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [enabled, setEnabled] = useState(() => {
    try {
      return localStorage.getItem("portfolio-motion") !== "off";
    } catch {
      return true;
    }
  });
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduced(q.matches);
    q.addEventListener("change", change);
    return () => q.removeEventListener("change", change);
  }, []);
  const toggle = () =>
    setEnabled((value) => {
      try {
        localStorage.setItem("portfolio-motion", value ? "off" : "on");
      } catch {}
      return !value;
    });
  return { motion: enabled && !reduced, toggle, reduced };
}
function useScrollEffects(root, enabled) {
  useEffect(() => {
    if (!enabled || !root.current) return undefined;
    const el = root.current,
      gallery = el.querySelector(".work-ribbon"),
      about = el.querySelector(".about-section"),
      markers = [...el.querySelectorAll(".stack-marker")];
    let frame = 0;
    const update = () => {
      frame = 0;
      const h = window.innerHeight;
      const r = gallery.getBoundingClientRect();
      if (r.bottom > 0 && r.top < h)
        gallery.style.setProperty("--ribbon-offset", `${(h - r.top) * 0.15}px`);
      const a = about.getBoundingClientRect();
      about.style.setProperty(
        "--read-progress",
        Math.max(0, Math.min(1, (h * 0.8 - a.top) / (a.height * 0.65))),
      );
      markers.forEach((marker, index) => {
        const card = marker.nextElementSibling;
        const progress = Math.max(
          0,
          Math.min(
            1,
            (80 - marker.getBoundingClientRect().top) /
              Math.max(1, card.offsetHeight),
          ),
        );
        card.style.setProperty(
          "--stack-scale",
          1 - (markers.length - index - 1) * 0.025 * progress,
        );
      });
    };
    const scroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", scroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", scroll);
      gallery.style.removeProperty("--ribbon-offset");
      about.style.removeProperty("--read-progress");
      markers.forEach((marker) =>
        marker.nextElementSibling.style.removeProperty("--stack-scale"),
      );
    };
  }, [root, enabled]);
}
function ContactButton({ children = "Contact me" }) {
  return (
    <a href="#contact" data-portrait-contact className="contact-pill">
      {children}
    </a>
  );
}
function Hero({ motion, toggle, reduced }) {
  return (
    <section id="home" className="hero" aria-labelledby="hero-title">
      <header className="site-header">
        <nav aria-label="Main navigation">
          {["about", "services", "projects", "contact"].map((id) => (
            <a key={id} href={`#${id}`}>
              {id}
            </a>
          ))}
        </nav>
      </header>
      <h1 id="hero-title" className="hero-heading silver">
        HI, I'M SACHIN
      </h1>
      <LivingPortrait motion={motion} />
      <div className="hero-bottom">
        <div className="hero-role">
          <p>
            WordPress developer
            <br />& SEO specialist.
          </p>
          <span>Thoughtful websites. Practical solutions.</span>
        </div>
        <div className="hero-actions">
          <ContactButton />
          <a
            className="resume-link"
            href={profile.resume}
            target="_blank"
            rel="noreferrer"
          >
            <FiDownload aria-hidden="true" /> Download resume
          </a>
        </div>
      </div>
      <div className="hero-meta">
        <span>Nagpur, India · Currently at Affinco</span>
        <button
          className="motion-toggle"
          type="button"
          onClick={toggle}
          disabled={reduced}
          aria-pressed={motion}
          aria-label={
            reduced
              ? "Motion disabled by your device preference"
              : `Turn motion ${motion ? "off" : "on"}`
          }
        >
          {motion ? (
            <FiPause aria-hidden="true" />
          ) : (
            <FiPlay aria-hidden="true" />
          )}{" "}
          Motion {motion ? "on" : "off"}
        </button>
      </div>
    </section>
  );
}
function WorkRibbon() {
  const rows = [
    work,
    projects.filter((p) => p.image).map((p) => ({ ...p, url: p.code })),
  ];
  return (
    <section className="work-ribbon" aria-label="A glimpse of my work">
      <div className="ribbon-caption">
        <span>A few things I've worked on</span>
        <span>Built, improved & maintained</span>
      </div>
      {rows.map((row, index) => (
        <div key={index} className={`ribbon-track ribbon-track-${index}`}>
          <div className="ribbon-row">
            {[0, 1, 2].map((copy) => (
              <div
                key={copy}
                className="ribbon-copy"
                aria-hidden={copy ? "true" : undefined}
              >
                {row.map((item) => (
                  <a
                    href={item.url}
                    key={item.name}
                    target="_blank"
                    rel="noreferrer"
                    tabIndex={copy ? -1 : undefined}
                    className="ribbon-tile"
                  >
                    <img
                      src={item.image}
                      alt={copy ? "" : `${item.name} website`}
                      loading="lazy"
                      width="420"
                      height="270"
                    />
                    <span>{item.name}</span>
                  </a>
                ))}
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
function About() {
  return (
    <section
      className="about-section section-space"
      id="about"
      aria-labelledby="about-title"
    >
      {["search-orbit", "plugin-block", "speed-bolt", "hosting-nodes"].map(
        (name, i) => (
          <img
            key={name}
            className={`about-object object-${i + 1}`}
            src={media(name)}
            alt=""
            loading="lazy"
            width="210"
            height="210"
          />
        ),
      )}
      <div className="about-center">
        <p className="eyebrow">A developer, with the bigger picture in mind.</p>
        <h2 className="display-title silver" id="about-title">
          About me
        </h2>
        <p
          className="about-copy"
          style={{ "--character-count": aboutText.length }}
        >
          <span className="sr-only">{aboutText}</span>
          <span aria-hidden="true">
            {[...aboutText].map((c, i) => (
              <span key={i} style={{ "--character-index": i }}>
                {c}
              </span>
            ))}
          </span>
        </p>
        <div className="experience-note">
          <span className="experience-monogram" aria-hidden="true">
            A
          </span>
          <div>
            <strong>{experience[0].role}</strong>
            <span>
              {experience[0].company} · {experience[0].start} – Present
            </span>
            <span>
              {durationSince(experience[0].startDate)} ·{" "}
              {experience[0].location}
            </span>
          </div>
        </div>
        <ContactButton>Let's work together</ContactButton>
      </div>
      <div className="skills-strip" aria-label="Tools and skills">
        {skills
          .flatMap((g) => g.items)
          .filter((_, i) => i % 3 === 0)
          .map((item) => (
            <span key={item}>{item}</span>
          ))}
      </div>
    </section>
  );
}
function Services() {
  const [open, setOpen] = useState(null);
  return (
    <section
      className="services-section section-space light-panel"
      id="services"
      aria-labelledby="services-title"
    >
      <div className="section-intro">
        <p className="eyebrow">The useful part.</p>
        <h2 className="display-title" id="services-title">
          Services
        </h2>
        <p>From the first idea to the everyday details.</p>
      </div>
      <div className="service-list">
        {services.map(([name, description], i) => (
          <article className="service-item" key={name}>
            <span className="service-number" aria-hidden="true">
              0{i + 1}
            </span>
            <div>
              <h3>
                <button
                  type="button"
                  className="service-title"
                  aria-expanded={open === i}
                  aria-controls={`service-${i}`}
                  onClick={() => setOpen(open === i ? null : i)}
                >
                  {name}
                  <FiPlus aria-hidden="true" />
                </button>
              </h3>
              <p>{description}</p>
              <div id={`service-${i}`} hidden={open !== i}>
                <a href="#contact" className="service-enquiry">
                  Talk about {name.toLowerCase()}
                </a>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
const selected = [
  {
    name: "Affinco",
    category: "Company website",
    description:
      "WordPress development and ongoing care for the agency I work with.",
    images: [work[0], work[1], work[3]],
    link: work[0].url,
    label: "Visit website",
  },
  {
    name: "Publishing, at scale",
    category: "Company & brand websites",
    description:
      "Development, optimisation and maintenance across Affinco's publishing brands.",
    images: [work[3], work[2], work[4]],
    link: work[1].url,
    label: "Explore AFFMaven",
  },
  {
    name: "Dynamic SEO Dates",
    category: "Custom WordPress plugin",
    title: "One small plugin. One less repetitive task.",
    description:
      "Auto-updating dates through shortcodes and a Gutenberg block for evergreen content.",
    art: "dynamic-dates",
    link: "#contact",
    label: "Discuss a plugin",
  },
];
function SelectedWork() {
  return (
    <section
      className="projects-section section-space dark-panel"
      id="projects"
      aria-labelledby="projects-title"
    >
      <div className="section-intro">
        <p className="eyebrow">A selection of the work.</p>
        <h2 className="display-title silver" id="projects-title">
          Projects
        </h2>
        <p>Real websites. Focused tools. A bit of curiosity.</p>
      </div>
      <div className="project-stack">
        {selected.map((item, i) => (
          <React.Fragment key={item.name}>
            <div className="stack-marker" aria-hidden="true" />
            <article className="stack-card" style={{ "--card-index": i }}>
              <div className="stack-card-header">
                <div className="project-identity">
                  <span className="project-number" aria-hidden="true">
                    0{i + 1}
                  </span>
                  <div>
                    <p className="eyebrow">{item.category}</p>
                    <h3>{item.name}</h3>
                  </div>
                </div>
                <a
                  className="outline-pill"
                  href={item.link}
                  target={item.link.startsWith("#") ? undefined : "_blank"}
                  rel="noreferrer"
                >
                  {item.label}
                </a>
              </div>
              <div
                className={`project-image-grid ${item.art ? "project-art-grid" : ""}`}
              >
                {item.art ? (
                  <>
                    <div className="plugin-copy">
                      <p className="eyebrow">
                        Purpose-built, without the bloat.
                      </p>
                      <h4>{item.title}</h4>
                      <p>{item.description}</p>
                      <div className="project-tags">
                        {["PHP", "Gutenberg", "WordPress"].map((tag) => (
                          <span key={tag}>{tag}</span>
                        ))}
                      </div>
                      <code>{new Date().getFullYear()}</code>
                      <span className="plugin-caption">
                        A simple idea for evergreen content.
                      </span>
                    </div>
                    <img
                      src={media(item.art)}
                      className="plugin-cover"
                      alt="Sculptural calendar illustration for Dynamic SEO Dates"
                      loading="lazy"
                      width="1400"
                      height="875"
                    />
                  </>
                ) : (
                  <>
                    <div className="image-pair">
                      {item.images.slice(1).map((image) => (
                        <a
                          key={image.name}
                          href={image.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <img
                            src={image.image}
                            alt={`${image.name} homepage`}
                            loading="lazy"
                            width="800"
                            height="600"
                          />
                          <span>{image.name}</span>
                        </a>
                      ))}
                    </div>
                    <a
                      className="project-main-image"
                      href={item.images[0].url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <img
                        src={item.images[0].image}
                        alt={`${item.images[0].name} homepage`}
                        loading="lazy"
                        width="1000"
                        height="750"
                      />
                    </a>
                  </>
                )}
              </div>
              <div className="project-card-foot">
                <p>
                  {item.art
                    ? "Custom plugins shaped around real workflows."
                    : item.description}
                </p>
                <span>
                  {item.art
                    ? "Shortcodes + blocks"
                    : "Development · SEO · Care"}
                </span>
              </div>
            </article>
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}
function PersonalProjects() {
  return (
    <section
      className="personal-section section-space"
      aria-labelledby="personal-title"
    >
      <div className="personal-heading">
        <div>
          <p className="eyebrow">After hours & side quests.</p>
          <h2 id="personal-title">
            Always building
            <br />
            something.
          </h2>
        </div>
        <p>
          From conference discovery to music players.
          <br />A few things I've made along the way.
        </p>
      </div>
      <div className="personal-grid">
        {projects
          .filter((p) => p.name !== "Dynamic SEO Dates")
          .map((project) => (
            <article className="personal-card" key={project.name}>
              <a
                className="personal-image"
                href={project.code}
                target="_blank"
                rel="noreferrer"
              >
                <img
                  src={project.image || media("conference-nights")}
                  alt={
                    project.image
                      ? `${project.name} screenshot`
                      : "Conference Nights event illustration"
                  }
                  loading="lazy"
                  width="700"
                  height="440"
                />
              </a>
              <div className="personal-card-top">
                <p className="eyebrow">{project.type}</p>
                <a
                  href={project.code}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`View ${project.name} on GitHub`}
                >
                  <FaGithub aria-hidden="true" />
                  <span className="sr-only">View {project.name} on GitHub</span>
                </a>
              </div>
              <h3>{project.name}</h3>
              <p>{project.text}</p>
              <div className="project-tags">
                {project.tags.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
            </article>
          ))}
      </div>
    </section>
  );
}
export function Contact() {
  const [status, setStatus] = useState("idle"),
    controller = useRef(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function submit(e) {
    e.preventDefault();
    if (status === "sending") return;
    const form = e.currentTarget,
      data = new FormData(form);
    if (data.get("website")) return;
    setStatus("sending");
    controller.current = new AbortController();
    try {
      const response = await fetch(form.action, {
        method: "POST",
        body: data,
        headers: { Accept: "application/json" },
        signal: controller.current.signal,
      });
      if (!response.ok) throw new Error("Contact request failed");
      setStatus("success");
      form.reset();
    } catch (error) {
      if (error.name !== "AbortError") setStatus("error");
    }
  }
  return (
    <section
      className="contact-section section-space"
      id="contact"
      aria-labelledby="contact-title"
    >
      <div className="contact-intro">
        <p className="eyebrow">Have something in mind?</p>
        <h2 className="display-title silver" id="contact-title">
          Let's talk.
        </h2>
        <p>
          A website to build. A problem to untangle.
          <br />A good place to start is a conversation.
        </p>
        <a className="contact-email" href={`mailto:${profile.email}`}>
          {profile.email}
        </a>
        <div className="contact-socials">
          <a href={profile.linkedin} target="_blank" rel="noreferrer">
            <FaLinkedin aria-hidden="true" /> LinkedIn
          </a>
          <a href={profile.github} target="_blank" rel="noreferrer">
            <FaGithub aria-hidden="true" /> GitHub
          </a>
          <a href={profile.resume} target="_blank" rel="noreferrer">
            <FiDownload aria-hidden="true" /> Resume
          </a>
        </div>
        <span className="contact-location">{profile.location}</span>
      </div>
      <form
        className="contact-form"
        action="https://getform.io/f/53b06dfa-c85b-4eed-b55c-a76a940adbcf"
        method="POST"
        onSubmit={submit}
      >
        <div className="form-row">
          <label>
            Your name
            <input
              type="text"
              name="name"
              autoComplete="name"
              maxLength="120"
              placeholder="How should I call you?"
              required
            />
          </label>
          <label>
            Email address
            <input
              type="email"
              name="email"
              autoComplete="email"
              maxLength="254"
              placeholder="you@example.com"
              required
            />
          </label>
        </div>
        <label>
          A little about your project
          <textarea
            name="message"
            rows="5"
            minLength="10"
            maxLength="6000"
            placeholder="What are you working on?"
            required
          />
        </label>
        <div className="honey" aria-hidden="true">
          <label>
            Website
            <input
              name="website"
              type="text"
              tabIndex="-1"
              autoComplete="off"
            />
          </label>
        </div>
        <button
          className="contact-pill"
          type="submit"
          disabled={status === "sending"}
        >
          {status === "sending" ? (
            "Sending…"
          ) : status === "success" ? (
            <>
              <FiCheck aria-hidden="true" /> Message sent
            </>
          ) : (
            <>
              <FiMail aria-hidden="true" /> Send message
            </>
          )}
        </button>
        <div className="form-status" role="status" aria-live="polite">
          {status === "success" &&
            "Thanks for reaching out. Your message has been sent."}
          {status === "error" && (
            <>
              The message couldn't be sent. Please try again or{" "}
              <a href={`mailto:${profile.email}`}>email me directly</a>.
            </>
          )}
        </div>
      </form>
    </section>
  );
}
function Footer() {
  return (
    <footer className="site-footer">
      <a href="#home" className="footer-name">
        Sachin Bhosale<span>WordPress Developer & SEO Specialist</span>
      </a>
      <p>© {new Date().getFullYear()} · Made with care, in Nagpur.</p>
      <a href="#home">Back to top</a>
    </footer>
  );
}
export default function Portfolio() {
  const root = useRef(null),
    preference = useMotion();
  useScrollEffects(root, preference.motion);
  useEffect(() => {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Person",
      name: profile.name,
      jobTitle: profile.title,
      url: "https://sachinbhosale07.github.io/react-portfolio/",
      sameAs: [profile.github, profile.linkedin],
      worksFor: {
        "@type": "Organization",
        name: "Affinco",
        url: "https://affinco.com",
      },
      address: {
        "@type": "PostalAddress",
        addressLocality: "Nagpur",
        addressRegion: "Maharashtra",
        addressCountry: "IN",
      },
    });
    document.head.appendChild(script);
    return () => script.remove();
  }, []);
  return (
    <div
      ref={root}
      className={`portfolio ${preference.motion ? "motion-on" : "motion-off"}`}
    >
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Hero {...preference} />
      <main id="main-content">
        <WorkRibbon />
        <About />
        <Services />
        <SelectedWork />
        <PersonalProjects />
        <Contact />
      </main>
      <Footer />
    </div>
  );
}
