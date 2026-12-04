/*
 * ─────────────────────────────────────────────────────────────
 *  SILKEN HOUR · SITE SETTINGS
 *  Everything you're likely to change lives in this one file.
 *  Edit the values between the quotes, save, and redeploy.
 *  Keep the commas and quotes exactly as they are.
 * ─────────────────────────────────────────────────────────────
 */
window.SILKEN_HOUR_CONFIG = {

  /* Launch-date line under the wordmark on the homepage.
     To hide it after launch, change  show: true  to  show: false  */
  launchDate: {
    show: false,
    text: "January 1, 2027",
  },

  /* Your wordmark. These two files were traced from your launch graphic:
     an espresso version for the ivory pages and an ivory version for the dark footer.
     To use an original logo file instead (sharper), upload it to public/assets/brand/
     (SVG is best, or a transparent PNG/WebP at least 1600px wide) and change the paths. */
  logo: {
    src: "/assets/brand/silken-hour-wordmark.svg",
    srcOnDark: "/assets/brand/silken-hour-wordmark-ivory.svg",
  },

  /* The translucent veil in the opening screen.
     Replace public/assets/images/veil.svg, or upload your own image
     (a transparent PNG or WebP works best) and change the path below.
     fit: "stretch" lets the veil reshape to the screen (best for the SVG);
     fit: "cover" keeps a photo's proportions and crops the edges instead. */
  veil: {
    src: "/assets/images/veil.svg",
    fit: "stretch",
  },

  /* Social links in the footer. A link only appears once it has a url.
     Example:  { label: "Instagram", url: "https://www.instagram.com/yourhandle" }  */
  social: [
    { label: "Instagram", url: "" },
    { label: "TikTok", url: "" },
  ],

  /* Portfolio gallery on the homepage. Hidden until  show: true  AND at
     least one item is listed. Upload photos to public/assets/portfolio/
     and list them like this (alt text describes the photo for people
     using screen readers):
       { image: "/assets/portfolio/aisha-and-omar.jpg",
         alt: "Bride laughing with her sisters before the nikkah",
         caption: "Aisha & Omar" },
  */
  portfolio: {
    show: false,
    heading: "Recent celebrations",
    items: [],
  },
};
