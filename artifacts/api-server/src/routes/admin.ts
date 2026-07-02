import { Router, type IRouter } from "express";

const router: IRouter = Router();

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "creatrix.";

/* POST /admin/login */
router.post("/admin/login", (req, res): void => {
  const { password } = req.body ?? {};
  if (!password || typeof password !== "string") {
    res.status(400).json({ error: "Password required" });
    return;
  }

  if (password !== ADMIN_PASSWORD) {
    res.status(401).json({ error: "Invalid password" });
    return;
  }

  req.session.isAdmin = true;
  res.json({ success: true });
});

/* POST /admin/logout */
router.post("/admin/logout", (req, res): void => {
  req.session.destroy(() => {
    res.json({ success: true, message: "Logged out" });
  });
});

/* GET /admin/me */
router.get("/admin/me", (req, res): void => {
  res.json({ authenticated: req.session.isAdmin === true });
});

export default router;
