const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".site-nav");

function closeMenu() {
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Open navigation");
  navigation.classList.remove("is-open");
  document.body.classList.remove("menu-open");
  document.querySelector("main").inert = false;
  document.querySelector("footer").inert = false;
}

menuButton.addEventListener("click", () => {
  const willOpen = menuButton.getAttribute("aria-expanded") !== "true";
  menuButton.setAttribute("aria-expanded", String(willOpen));
  menuButton.setAttribute("aria-label", willOpen ? "Close navigation" : "Open navigation");
  navigation.classList.toggle("is-open", willOpen);
  document.body.classList.toggle("menu-open", willOpen);
  document.querySelector("main").inert = willOpen;
  document.querySelector("footer").inert = willOpen;
});

navigation.addEventListener("click", (event) => {
  if (event.target.closest("a")) closeMenu();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && navigation.classList.contains("is-open")) {
    closeMenu();
    menuButton.focus();
  }
});

window.matchMedia("(min-width: 801px)").addEventListener("change", closeMenu);

const flow = document.querySelector(".flow");
if (flow && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      flow.classList.add("is-visible");
      observer.disconnect();
    }
  }, { threshold: 0.3 });
  observer.observe(flow);
} else if (flow) {
  flow.classList.add("is-visible");
}

// WebMCP tools for the public portfolio.
// No dependencies, network requests, credentials, or external side effects.
(function registerPortfolioTools() {
  "use strict";

  // Prefer the API used by current WebMCP browser integrations; also support
  // older previews and the newer draft ToolManager registration interface.
  const documentContext = document.modelContext;
  const legacyContext = navigator.modelContext;
  const context = typeof documentContext?.registerTool === "function"
    ? documentContext
    : typeof legacyContext?.registerTool === "function"
      ? legacyContext
      : null;
  const manager = typeof window.toolManager?.registerTool === "function"
    ? window.toolManager
    : null;

  if (!context && !manager) return;

  const lifecycle = new AbortController();
  const sectionIds = [
    "top", "about", "expertise", "work", "platforms",
    "linked-work", "services", "approach", "contact"
  ];

  const noInput = { type: "object", properties: {}, additionalProperties: false };

  // Read visible, published site content directly rather than duplicating
  // descriptions or contact details that may change in index.html.
  const cleanText = (element) =>
    element?.textContent?.replace(/\s+/g, " ").trim() || "";

  const readText = (selector, root = document) =>
    cleanText(root.querySelector(selector));

  const readAll = (selector, root = document) =>
    Array.from(root.querySelectorAll(selector));

  const linkUrl = (selector, root = document) => {
    const link = root.querySelector(selector);
    return link ? link.href : null;
  };

  function sectionHeading(section) {
    return readText("h2, h3", section) || readText(".brand-name", section);
  }

  function validateInput(input, allowedKeys) {
    if (!input || typeof input !== "object" || Array.isArray(input) ||
        Object.keys(input).some((key) => !allowedKeys.includes(key))) {
      throw new TypeError("Invalid tool arguments.");
    }
  }

  function makeTool(name, title, description, inputSchema, readOnly, handler) {
    return {
      name,
      title,
      description,
      inputSchema,
      annotations: { readOnlyHint: readOnly, untrustedContentHint: false },
      async execute(input = {}) {
        validateInput(input, Object.keys(inputSchema.properties));
        return handler(input);
      }
    };
  }

  const tools = [
    makeTool(
      "get_developer_profile",
      "Get developer profile",
      "Read Sanket Patel's public developer profile, experience, technical expertise and resume link.",
      noInput,
      true,
      () => ({
        name: document.querySelector('meta[name="author"]')?.content || "",
        introduction: readText(".hero-lede"),
        careerHighlights: readAll(".facts-grid > div").map((item) => ({
          value: readText("strong", item),
          description: readText("span", item)
        })),
        biography: readAll("#about .about-copy > p:not(.link-note)").map(cleanText),
        expertise: readAll("#expertise .expertise-grid article").map((card) => ({
          title: readText("h3", card),
          description: readText("p", card),
          technologies: readAll(".tag-list span", card).map(cleanText)
        })),
        resumeUrl: linkUrl("#about .about-links a:first-child"),
        resumeAccessNote: readText("#about .link-note"),
        introductionVideoUrl: linkUrl("#about .about-links a:nth-child(2)")
      })
    ),
    makeTool(
      "list_development_services",
      "List development services",
      "List the software development, Shopify, integration, maintenance and leadership services offered on the portfolio.",
      noInput,
      true,
      () => ({
        services: readAll("#services .service-grid article, #services .leadership-card")
          .map((card) => ({
            title: readText("h3", card),
            description: readText("p", card)
          }))
      })
    ),
    makeTool(
      "list_shopify_apps",
      "List Shopify apps",
      "List Sanket's published Shopify apps, what they do, and their official Shopify App Store links.",
      noInput,
      true,
      () => ({
        apps: readAll("#linked-work .project-card").map((card) => ({
          name: readText("h4", card),
          description: readText("p", card),
          listingUrl: linkUrl(".project-links a", card)
        }))
      })
    ),
    makeTool(
      "get_contact_links",
      "Get public contact links",
      "Get the public contact and social profile links for Sanket Patel. Does not open a link or send any message.",
      noInput,
      true,
      () => ({
        emailUrl: linkUrl('#contact a[href^="mailto:"]'),
        links: readAll("#contact .contact-links a").map((link) => ({
          label: (link.firstChild?.textContent || "").trim(),
          url: link.href
        }))
      })
    ),
    makeTool(
      "navigate_to_section",
      "Navigate to portfolio section",
      "Scroll the current portfolio page to the selected section and update its URL fragment. Does not open external websites.",
      {
        type: "object",
        properties: {
          section: {
            type: "string",
            enum: sectionIds,
            description: "Portfolio section ID; linked-work is the Shopify apps showcase."
          }
        },
        required: ["section"],
        additionalProperties: false
      },
      false,
      ({ section }) => {
        if (typeof section !== "string" || !sectionIds.includes(section)) {
          throw new TypeError("Unknown portfolio section.");
        }
        const target = document.getElementById(section);
        if (!target) throw new Error("Portfolio section is not available.");

        if (navigation.classList.contains("is-open")) closeMenu();

        // Match the site's existing anchor-navigation behavior while avoiding
        // an asynchronous smooth animation during a tool call.
        const fragment = "#" + section;
        if (window.location.hash !== fragment) {
          window.history.pushState(null, "", fragment);
        }
        target.scrollIntoView({ behavior: "instant", block: "start" });

        return {
          status: "navigated",
          section,
          heading: sectionHeading(target),
          url: window.location.href
        };
      }
    )
  ];

  function register(tool) {
    const options = { signal: lifecycle.signal };
    if (context) return context.registerTool(tool, options);

    // Draft ToolManager keeps the natural-language metadata in a dictionary.
    const { name, execute, ...metadata } = tool;
    return manager.registerTool({
      name,
      execute,
      naturalLanguageProperties: {
        ...metadata,
        outputSchema: { type: "object" }
      }
    }, options);
  }

  tools.forEach((tool) => {
    try {
      Promise.resolve(register(tool)).catch((error) => {
        console.warn("[Portfolio WebMCP] Tool registration failed:", tool.name, error);
      });
    } catch (error) {
      console.warn("[Portfolio WebMCP] Tool registration failed:", tool.name, error);
    }
  });

  // Preserve registrations if the browser caches this page for Back/Forward.
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) lifecycle.abort();
  });
})();
