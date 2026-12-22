export function demo() {
  const people = [
    [
      "Maya Chen",
      "Frontend engineer",
      "React,TypeScript,Accessibility",
      40,
      90,
    ],
    ["Alex Morgan", "Backend engineer", "Python,SQL,API", 40, 100],
    ["Priya Shah", "Product designer", "Figma,UX,Accessibility", 40, 80],
    ["Jon Bell", "Platform engineer", "Cloud,API,Python", 40, 90],
    ["Sofia Rivera", "QA engineer", "Testing,TypeScript,SQL", 40, 75],
    ["Theo Park", "Full-stack engineer", "React,API,SQL", 40, 100],
  ].map(([name, role, tags, hours, availability], i) => ({
    id: "P" + i,
    name,
    role,
    skills: tags.split(","),
    hours,
    availability,
  }));
  const tasks = [
    ["Build checkout flow", "React,TypeScript", 18, 0, 0],
    ["Fix payment retries", "Python,API", 16, 0, 1],
    ["Design order tracking", "Figma,UX", 14, 1, 2],
    ["Add checkout regression tests", "Testing", 12, 1, 4],
    ["Set up release pipeline", "Cloud", 16, 1, 3],
    ["Optimize product search", "SQL,API", 18, 1, 5],
    ["Review mobile navigation", "Accessibility,UX", 10, 2, 2],
    ["Improve cart accessibility", "React,Accessibility", 12, 2, 0],
    ["Add shipment notifications", "API,Python", 14, 2, 1],
    ["Test discount rules", "Testing,SQL", 10, 2, 4],
    ["Refresh staging environment", "Cloud", 10, 3, 3],
    ["Build saved items page", "React", 12, 2],
    ["Audit inventory queries", "SQL", 8, 3],
    ["Localize confirmation emails", "Translation", 6, 3],
    ["Review launch metrics", "SQL", 8, 2, undefined, 2],
    ["Design loyalty rewards", "UX", 16, 1, undefined, 2],
    ["Deploy monitoring alerts", "Cloud", 12, 1, undefined, 2],
  ].map(([title, tags, hours, priority, owner, sprint = 1], i) => ({
    id: "SW-" + (101 + i),
    title,
    skills: tags.split(","),
    hours,
    priority: ["Critical", "High", "Medium", "Low"][priority],
    owner: owner === undefined ? "" : "P" + owner,
    sprint,
    locked: false,
  }));
  return { sprints: [1, 2], people, tasks };
}
