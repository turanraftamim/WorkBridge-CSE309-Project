/* ==========================================================================
   WorkBridge — sample data
   Shared by the browser demo mode (window.WB_SEED) and the server's database
   seed (require). Passwords are plain here and hashed by whoever loads them;
   accounts with password null cannot log in.
   ========================================================================== */
(function (root) {
  "use strict";
  const DAY = 864e5;
  const ago = (days, hours = 0) => new Date(Date.now() - days * DAY - hours * 36e5).toISOString();

  function seed() {
    const users = [
      { id: "u_admin", name: "WorkBridge Admin", email: "admin@workbridge.com", password: "admin1234", role: "employer", isAdmin: true, location: "Dhaka", headline: "Platform administrator", bio: "Keeps WorkBridge safe and running.", skills: [], verified: true, createdAt: ago(1000) },
      { id: "u_demo", name: "Turan Smith", email: "demo@workbridge.com", password: "demo1234", role: "worker", phone: "01711-000000", location: "Dhaka", headline: "Licensed electrician & AC technician", bio: "Electrician with 5+ years of experience in residential and commercial wiring. Certified, safety-first and on time.", skills: ["Electrical Wiring", "AC Repair", "Maintenance", "Safety Compliance"], experience: "mid", portfolio: "", verified: true, createdAt: ago(120), prefs: { email: true, sms: false, jobAlerts: true, messages: true, profileVisible: true, showContact: false } },
      { id: "u_bsc", name: "Building Solutions Co.", email: "hr@buildingsolutions.bd", password: null, role: "employer", location: "Dhaka", headline: "Commercial building maintenance since 2014", bio: "Quality construction and maintenance services across Dhaka for over 10 years.", skills: [], verified: true, rating: 4.6, reviews: 28, createdAt: ago(900) },
      { id: "u_cd", name: "City Developers Ltd.", email: "jobs@citydev.bd", password: null, role: "employer", location: "Chattogram", headline: "Residential projects in Chattogram", bio: "We build and renovate apartment complexes in Chattogram and Cox's Bazar.", skills: [], verified: true, rating: 4.4, reviews: 41, createdAt: ago(700) },
      { id: "u_tn", name: "TechNest BD", email: "talent@technest.bd", password: null, role: "employer", location: "Dhaka", headline: "Software studio for local SMEs", bio: "We help small businesses go online with websites, apps and digital tools.", skills: [], verified: true, rating: 4.8, reviews: 17, createdAt: ago(400) },
      { id: "u_hs", name: "HomeServe Sylhet", email: "hello@homeserve.bd", password: null, role: "employer", location: "Sylhet", headline: "Home services marketplace partner", bio: "Cleaning, plumbing and repair services for homes in Sylhet.", skills: [], verified: false, rating: 4.1, reviews: 9, createdAt: ago(300) },
      { id: "u_sa", name: "Salma Akter", email: "salma@example.com", password: null, role: "worker", location: "Chattogram", headline: "Graphic designer · brand & social media", bio: "Freelance designer helping local brands look professional.", skills: ["Branding", "Illustrator", "Social Media"], verified: true, rating: 4.9, reviews: 33, createdAt: ago(500) },
      { id: "u_rk", name: "Rafiq Karim", email: "rafiq@example.com", password: null, role: "worker", location: "Dhaka", headline: "Plumber · 8 years experience", bio: "Pipe fitting, bathroom installs, leak repair.", skills: ["Plumbing", "Pipe Fitting"], verified: true, rating: 4.7, reviews: 52, createdAt: ago(800) },
      { id: "u_nh", name: "Nusrat Hasan", email: "nusrat@example.com", password: null, role: "worker", location: "Dhaka", headline: "Math & physics tutor (BUET)", bio: "Tutoring SSC/HSC students for 4 years.", skills: ["Math", "Physics", "Tutoring"], verified: true, rating: 5, reviews: 21, createdAt: ago(350) },
      { id: "u_mk", name: "Mahmud Khan", email: "mahmud@example.com", password: null, role: "worker", location: "Dhaka", headline: "Electrician · industrial & residential", bio: "Certified electrician.", skills: ["Electrical Wiring", "Troubleshooting"], verified: false, rating: 4.3, reviews: 12, createdAt: ago(200) },
    ];

    const J = (o) => Object.assign({ kind: "job", status: "active", views: 50 + Math.floor(Math.random() * 400), urgent: false, remote: false, budgetType: "fixed", skills: [] }, o);
    const jobs = [
      J({ id: "j1", title: "Electrician for office rewiring", category: "electrical", jobType: "Contract", location: "Dhaka", area: "Motijheel", budgetMin: 15000, budgetMax: 20000, ownerId: "u_bsc", createdAt: ago(2), urgent: true, duration: "2 weeks", experience: "Mid level", skills: ["Electrical Wiring", "Maintenance", "Troubleshooting", "Safety Procedures"], description: "We need an experienced electrician to fix wiring issues across three floors of our Motijheel office building.\n\nYou will trace faults, replace damaged wiring, and upgrade the distribution boards to current safety standards. Work starts immediately and is expected to last about two weeks.\n\nRequirements:\n• 3+ years of commercial electrical work\n• Knowledge of BNBC electrical codes\n• Own basic tools; we provide materials" }),
      J({ id: "j2", title: "Plumber for 12-unit apartment block", category: "plumbing", jobType: "Contract", location: "Chattogram", area: "Khulshi", budgetMin: 25000, budgetMax: 35000, ownerId: "u_cd", createdAt: ago(1), duration: "3 weeks", experience: "Senior", skills: ["Plumbing", "Pipe Fitting", "Bathroom Installation"], description: "Install water lines and bathroom fittings for a new 12-unit residential building in Khulshi. You'll work alongside our site engineer.\n\nBring your own crew of 1–2 helpers if possible." }),
      J({ id: "j3", title: "Frontend developer (React) for SME portal", category: "it", jobType: "Freelance", location: "Remote", remote: true, budgetMin: 60000, budgetMax: 90000, ownerId: "u_tn", createdAt: ago(0, 5), duration: "2 months", experience: "Mid level", skills: ["React", "JavaScript", "CSS", "REST APIs"], description: "Build the customer-facing portal for a retail SME client. Designs are ready in Figma; the API is in progress.\n\nYou'll ship responsive pages, form flows and a simple dashboard. Weekly check-ins over Google Meet." }),
      J({ id: "j4", title: "Home deep cleaning (3-bedroom flat)", category: "cleaning", jobType: "Temporary", location: "Sylhet", area: "Zindabazar", budgetMin: 3500, budgetMax: 3500, ownerId: "u_hs", createdAt: ago(0, 9), urgent: true, duration: "1 day", experience: "Entry level", skills: ["Deep Cleaning", "Kitchen Cleaning"], description: "One-day deep cleaning of a 3-bedroom flat before new tenants move in. Cleaning supplies provided." }),
      J({ id: "j5", title: "Logo and social media kit for bakery", category: "design", jobType: "Freelance", location: "Remote", remote: true, budgetMin: 8000, budgetMax: 12000, ownerId: "u_tn", createdAt: ago(3), duration: "10 days", experience: "Any", skills: ["Branding", "Illustrator", "Social Media"], description: "A new home bakery in Dhanmondi needs a logo, colour palette and 10 Facebook/Instagram post templates." }),
      J({ id: "j6", title: "HSC physics tutor (3 days/week)", category: "teaching", jobType: "Part-time", location: "Dhaka", area: "Uttara", budgetMin: 8000, budgetMax: 10000, budgetType: "monthly", ownerId: "u_bsc", createdAt: ago(4), duration: "Ongoing", experience: "Any", skills: ["Physics", "Tutoring"], description: "Looking for a patient tutor for an HSC 2nd-year student in Uttara Sector 7. Evenings, 3 days a week." }),
      J({ id: "j7", title: "Delivery rider with own motorbike", category: "delivery", jobType: "Full-time", location: "Dhaka", area: "Gulshan", budgetMin: 18000, budgetMax: 22000, budgetType: "monthly", ownerId: "u_hs", createdAt: ago(5), duration: "Ongoing", experience: "Entry level", skills: ["Motorbike", "Navigation"], description: "Deliver groceries in Gulshan, Banani and Baridhara. Fuel allowance included. Must have a valid license." }),
      J({ id: "j8", title: "Mason for boundary wall construction", category: "construction", jobType: "Contract", location: "Rajshahi", budgetMin: 900, budgetMax: 1200, budgetType: "hourly", ownerId: "u_cd", createdAt: ago(6), duration: "1 week", experience: "Mid level", skills: ["Masonry", "Bricklaying"], description: "Build a 60-ft brick boundary wall around a family property in Rajshahi. Materials on site." }),
      J({ id: "j9", title: "AC servicing for 8 split units", category: "electrical", jobType: "Temporary", location: "Dhaka", area: "Banani", budgetMin: 6400, budgetMax: 8000, ownerId: "u_bsc", createdAt: ago(1, 3), urgent: true, duration: "2 days", experience: "Mid level", skills: ["AC Repair", "Maintenance"], description: "Annual servicing (cleaning, gas check) for 8 split AC units in a Banani office." }),
      J({ id: "j10", title: "WordPress site for travel agency", category: "it", jobType: "Freelance", location: "Remote", remote: true, budgetMin: 25000, budgetMax: 40000, ownerId: "u_tn", createdAt: ago(8), duration: "1 month", experience: "Mid level", skills: ["WordPress", "PHP", "SEO"], description: "Build a 6-page WordPress site with a tour package listing and inquiry form." }),
      J({ id: "j11", title: "Bathroom leak repair", category: "plumbing", jobType: "Temporary", location: "Khulna", budgetMin: 2500, budgetMax: 4000, ownerId: "u_hs", createdAt: ago(2, 6), duration: "1 day", experience: "Any", skills: ["Plumbing", "Leak Repair"], description: "Persistent leak under the bathroom sink and a running toilet. Need someone this week." }),
      J({ id: "j12", title: "Office cleaner (morning shift)", category: "cleaning", jobType: "Part-time", location: "Chattogram", area: "Agrabad", budgetMin: 9000, budgetMax: 9000, budgetType: "monthly", ownerId: "u_cd", createdAt: ago(9), duration: "Ongoing", experience: "Entry level", skills: ["Office Cleaning"], description: "Clean a 2,000 sq ft office in Agrabad, 7–10 am, Saturday to Thursday." }),
      J({ id: "j13", title: "Video editor for YouTube channel", category: "design", jobType: "Freelance", location: "Remote", remote: true, budgetMin: 1500, budgetMax: 2500, ownerId: "u_tn", createdAt: ago(11), duration: "Ongoing", experience: "Any", skills: ["Premiere Pro", "Video Editing"], description: "Edit 2 cooking videos per week (10–15 min each). Paid per video." }),
      J({ id: "j14", title: "Painter for 2-storey house exterior", category: "construction", jobType: "Contract", location: "Mymensingh", budgetMin: 30000, budgetMax: 40000, ownerId: "u_cd", createdAt: ago(12), duration: "10 days", experience: "Mid level", skills: ["Painting", "Surface Prep"], description: "Exterior weather-coat painting for a 2-storey house. Paint supplied by owner." }),
      // Services offered by workers
      J({ id: "s1", kind: "service", title: "Professional plumbing & leak repair", category: "plumbing", jobType: "Freelance", location: "Dhaka", budgetMin: 800, budgetType: "hourly", ownerId: "u_rk", createdAt: ago(3), duration: "On demand", experience: "Senior", skills: ["Plumbing", "Pipe Fitting", "Leak Repair"], description: "Eight years fixing leaks, fitting bathrooms and installing water pumps across Dhaka. Same-day visits when available." }),
      J({ id: "s2", kind: "service", title: "Brand identity & social media design", category: "design", jobType: "Freelance", location: "Remote", remote: true, budgetMin: 5000, budgetMax: 15000, ownerId: "u_sa", createdAt: ago(5), duration: "Per project", experience: "Senior", skills: ["Branding", "Illustrator", "Social Media"], description: "Logos, brand kits and post templates for small businesses. 33 five-star reviews." }),
      J({ id: "s3", kind: "service", title: "Math & physics tutoring (SSC/HSC)", category: "teaching", jobType: "Part-time", location: "Dhaka", budgetMin: 6000, budgetType: "monthly", ownerId: "u_nh", createdAt: ago(7), duration: "Ongoing", experience: "Mid level", skills: ["Math", "Physics", "Tutoring"], description: "BUET student tutoring SSC/HSC math and physics, online or in Mirpur/Dhanmondi." }),
      // Demo user's own posts
      J({ id: "j15", title: "Helper for electrical installation work", category: "electrical", jobType: "Temporary", location: "Dhaka", area: "Mirpur", budgetMin: 1200, budgetType: "fixed", ownerId: "u_demo", createdAt: ago(4), duration: "3 days", experience: "Entry level", skills: ["Electrical Wiring"], description: "I need a helper for a 3-day flat rewiring job in Mirpur 10. Daily rate, lunch provided." }),
      J({ id: "s4", kind: "service", title: "Electrical wiring & AC repair", category: "electrical", jobType: "Freelance", location: "Dhaka", budgetMin: 700, budgetType: "hourly", ownerId: "u_demo", createdAt: ago(20), duration: "On demand", experience: "Mid level", skills: ["Electrical Wiring", "AC Repair"], description: "House wiring, fan/light installation, AC servicing. Licensed and insured." }),
    ];

    const applications = [
      { id: "a1", jobId: "j1", userId: "u_demo", cover: "I have rewired two commercial buildings in Motijheel and can start tomorrow.", rate: 18000, status: "interview", createdAt: ago(1, 2) },
      { id: "a2", jobId: "j9", userId: "u_demo", cover: "AC servicing is my speciality — I can finish all 8 units in one day.", rate: 7000, status: "pending", createdAt: ago(0, 20) },
      { id: "a3", jobId: "j14", userId: "u_demo", cover: "I have painting experience as well.", rate: 32000, status: "rejected", createdAt: ago(10) },
      { id: "a4", jobId: "j8", userId: "u_demo", cover: "Available for the full week.", rate: 1000, status: "accepted", createdAt: ago(5) },
      { id: "a5", jobId: "j15", userId: "u_mk", cover: "I can help for all 3 days and have my own tools.", rate: 1200, status: "pending", createdAt: ago(2) },
      { id: "a6", jobId: "j15", userId: "u_rk", cover: "I usually do plumbing but have helped on wiring jobs.", rate: 1100, status: "pending", createdAt: ago(1) },
    ];

    const conversations = [
      { id: "c1", members: ["u_demo", "u_bsc"], jobId: "j1", messages: [
        { from: "u_bsc", text: "Hi Turan, thanks for applying to the office rewiring job.", at: ago(1, 1) },
        { from: "u_bsc", text: "Could you come for a short site visit on Sunday at 10 am?", at: ago(1, 1) },
        { from: "u_demo", text: "Sunday 10 am works. Which floor should I come to?", at: ago(1) },
        { from: "u_bsc", text: "Reception on the ground floor. Ask for Mr. Karim.", at: ago(0, 22) },
      ], readBy: { u_demo: ago(0, 21) } },
      { id: "c2", members: ["u_demo", "u_cd"], jobId: "j8", messages: [
        { from: "u_cd", text: "Congratulations — you've been selected for the boundary wall job!", at: ago(4) },
        { from: "u_cd", text: "Can you start on Saturday? We'll share the site location.", at: ago(0, 3) },
      ], readBy: { u_demo: ago(4) } },
      { id: "c3", members: ["u_demo", "u_mk"], jobId: "j15", messages: [
        { from: "u_mk", text: "Assalamu alaikum, I applied for your helper position. Is it still open?", at: ago(2) },
      ], readBy: {} },
    ];

    const notifications = [
      { id: "n1", userId: "u_demo", type: "interview", text: "Building Solutions Co. invited you to interview for “Electrician for office rewiring”.", link: "applications.html", read: false, createdAt: ago(1, 1) },
      { id: "n2", userId: "u_demo", type: "message", text: "New message from City Developers Ltd.", link: "messages.html?c=c2", read: false, createdAt: ago(0, 3) },
      { id: "n3", userId: "u_demo", type: "application", text: "Mahmud Khan applied to your post “Helper for electrical installation work”.", link: "my-posts.html", read: false, createdAt: ago(2) },
      { id: "n4", userId: "u_demo", type: "accepted", text: "You were hired for “Mason for boundary wall construction”.", link: "applications.html", read: true, createdAt: ago(4) },
      { id: "n5", userId: "u_demo", type: "job", text: "3 new electrical jobs near Dhaka match your skills.", link: "search.html?cat=electrical&loc=Dhaka", read: true, createdAt: ago(6) },
      { id: "n6", userId: "u_demo", type: "system", text: "Welcome to WorkBridge! Complete your profile to get noticed.", link: "profile.html", read: true, createdAt: ago(30) },
    ];

    const reports = [
      { id: "r1", jobId: "j13", reporterId: "u_demo", reason: "Suspicious pay", details: "Pay per video seems far below market rate.", status: "open", createdAt: ago(1, 4) },
    ];
    const contacts = [
      { id: "m1", userId: null, name: "Karim Uddin", email: "karim@example.com", subject: "Account & login", message: "I registered with the wrong email address. How can I change it?", status: "open", createdAt: ago(0, 6) },
      { id: "m2", userId: "u_demo", name: "Turan Smith", email: "demo@workbridge.com", subject: "Suggestion", message: "It would be great to filter jobs by distance from my area.", status: "resolved", createdAt: ago(9) },
    ];
    users.forEach((u) => {
      u.isAdmin = !!u.isAdmin; u.status = u.status || "active"; u.phone = u.phone || ""; u.location = u.location || "";
      u.headline = u.headline || ""; u.bio = u.bio || ""; u.experience = u.experience || ""; u.portfolio = u.portfolio || "";
      u.rating = u.rating || null; u.reviews = u.reviews || 0;
      u.prefs = u.prefs || { email: true, sms: false, jobAlerts: true, messages: true, profileVisible: true, showContact: false };
    });
    return { version: 3, users, jobs, applications, conversations, notifications, saved: { u_demo: ["j3", "j2"] }, contacts, reports };
  }

  if (typeof module !== "undefined" && module.exports) module.exports = seed;
  else root.WB_SEED = seed;
})(typeof window !== "undefined" ? window : globalThis);
