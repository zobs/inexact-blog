import fs from "node:fs";
import pluginRss from "@11ty/eleventy-plugin-rss";

function stripHtmlAndIframes(html = "") {
  return String(html)
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, " ")
    .replace(/<div[^>]*class=["'][^"']*pm-embed-div[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, " ")
    .replace(/<div[^>]*class=["'][^"']*pm-attribution-div[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, " ")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export default function (eleventyConfig) {
  eleventyConfig.addPlugin(pluginRss);

  eleventyConfig.addPassthroughCopy("src/assets");
  if (fs.existsSync("src/wp-content")) {
    eleventyConfig.addPassthroughCopy("src/wp-content");
  }

  // Collections (ascending by date; reverse in templates and feeds for newest-first)
  const sortByDateAsc = (a, b) => a.date - b.date;

  eleventyConfig.addCollection("allPosts", (collectionApi) => {
    return collectionApi
      .getFilteredByGlob("src/posts/**/*.{md,njk,html}")
      .sort(sortByDateAsc);
  });

  eleventyConfig.addCollection("crosswords", (collectionApi) => {
    return collectionApi
      .getFilteredByGlob("src/posts/**/*.{md,njk,html}")
      .filter((item) => (item.data.tags || []).includes("crosswords"))
      .sort(sortByDateAsc);
  });

  eleventyConfig.addCollection("blogPosts", (collectionApi) => {
    return collectionApi
      .getFilteredByGlob("src/posts/**/*.{md,njk,html}")
      .filter((item) => !(item.data.tags || []).includes("crosswords"))
      .sort(sortByDateAsc);
  });

  eleventyConfig.addCollection("puzzles", (collectionApi) => {
    return collectionApi
      .getFilteredByGlob("src/posts/**/*.{md,njk,html}")
      .filter((item) => {
        const tags = item.data.tags || [];
        return tags.includes("puzzles") || !tags.includes("crosswords");
      })
      .sort(sortByDateAsc);
  });

  // Filters
  eleventyConfig.addFilter("readableDate", (dateObj) => {
    if (!dateObj) return "";
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }).format(d);
  });

  eleventyConfig.addFilter("htmlDateString", (dateObj) => {
    if (!dateObj) return "";
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    return d.toISOString().slice(0, 10);
  });

  eleventyConfig.addFilter("rfc822UtcDate", (dateObj) => {
    if (!dateObj) return "";
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    return d.toUTCString();
  });

  eleventyConfig.addFilter("plainExcerpt", (post, maxLength = 240) => {
    if (!post) return "";
    const explicit = post.data?.description;
    if (explicit && String(explicit).trim()) {
      return stripHtmlAndIframes(explicit);
    }
    const text = stripHtmlAndIframes(post.templateContent || "");
    if (text.length <= maxLength) return text;
    const clipped = text.slice(0, maxLength).replace(/\s+\S*$/, "");
    return `${clipped}…`;
  });

  eleventyConfig.addFilter("primaryCategory", (tags = []) => {
    if (tags.includes("crosswords")) {
      return { label: "Crosswords", url: "/crosswords/" };
    }
    if (tags.includes("puzzles")) {
      return { label: "Puzzles", url: "/category/puzzles/" };
    }
    return { label: "Blog", url: "/blog/" };
  });

  eleventyConfig.addFilter("displayTags", (tags = []) => {
    const hidden = new Set(["all", "post", "posts", "crosswords", "blog"]);
    return tags.filter((tag) => !hidden.has(String(tag).toLowerCase()));
  });

  eleventyConfig.addFilter("currentYear", () => new Date().getUTCFullYear());

  return {
    dir: {
      input: "src",
      includes: "_includes",
      data: "_data",
      output: "_site",
    },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}
