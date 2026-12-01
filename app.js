(() => {
  const cfg = window.APP_CONFIG || {};
  const $ = id => document.getElementById(id);
  const loginMessage = $("loginMessage");
  if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY ||
      cfg.SUPABASE_URL.includes("PASTE_") || cfg.SUPABASE_ANON_KEY.includes("PASTE_")) {
    loginMessage.textContent = "يلزم ربط الموقع بمشروع Supabase أولًا عبر ملف config.js.";
    $("enterBtn").disabled = true;
    return;
  }

  const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const initials = s => String(s || "؟").trim().split(/\s+/).slice(0,2).map(x => x[0]).join("");
  const dateFmt = s => new Date(s).toLocaleDateString("ar-SA",{day:"numeric",month:"short",year:"numeric"});

  function normalizePhone(raw) {
    let p = String(raw || "").replace(/[\s()-]/g, "");
    if (/^05\d{8}$/.test(p)) return "+966" + p.slice(1);
    if (/^5\d{8}$/.test(p)) return "+966" + p;
    if (/^9665\d{8}$/.test(p)) return "+" + p;
    if (/^\+9665\d{8}$/.test(p)) return p;
    throw new Error("اكتبي رقم جوال سعودي صحيحًا مثل 05XXXXXXXX.");
  }

  function level(points) {
    return points >= 30 ? "إنجاز متميز" : points >= 15 ? "متفاعلة" : "بداية الإنجاز";
  }

  async function enter() {
    loginMessage.textContent = "";
    $("enterBtn").disabled = true;
    $("enterBtn").textContent = "جارٍ البحث...";
    try {
      const phone = normalizePhone($("phoneInput").value);
      const [{ data: member, error: memberError }, { data: board, error: boardError }] = await Promise.all([
        sb.rpc("lookup_team_member", { p_phone: phone }),
        sb.rpc("get_team_leaderboard")
      ]);
      if (memberError) throw memberError;
      if (boardError) throw boardError;
      if (!member || !member.found) throw new Error("هذا الرقم غير مسجل. تواصلي مع قائدة الفريق لإضافته.");
      const leaderboard = board || [];
      const rank = leaderboard.findIndex(m => m.display_name === member.display_name && Number(m.points_total) === Number(member.points_total)) + 1;

      $("topName").textContent = member.display_name;
      $("topAvatar").textContent = initials(member.display_name);
      $("welcomeHeading").textContent = `مرحبًا، ${member.display_name} 👋`;
      $("memberWelcome").textContent = `أهلًا ${member.display_name}!`;
      $("myPoints").textContent = Number(member.points_total).toLocaleString("en");
      $("myRank").textContent = rank > 0 ? `#${rank}` : "—";
      $("myTransactions").textContent = (member.history || []).length;
      $("todayDate").textContent = new Date().toLocaleDateString("ar-SA",{weekday:"long",day:"numeric",month:"long"});

      $("leaderboardBody").innerHTML = leaderboard.map((m,i) => `
        <tr>
          <td><span class="rank">#${i+1}</span></td>
          <td><div class="person-cell"><span class="person-avatar">${esc(initials(m.display_name))}</span><b>${esc(m.display_name)}</b></div></td>
          <td><b>${Number(m.points_total).toLocaleString("en")}</b> نقطة</td>
          <td><span class="level-pill">${level(Number(m.points_total))}</span></td>
        </tr>`).join("") || '<tr><td colspan="4">لا توجد عضوات مسجلات بعد.</td></tr>';

      $("myActivity").innerHTML = (member.history || []).map(t => {
        const positive = Number(t.delta) > 0;
        return `<div class="activity-item">
          <div class="activity-symbol ${positive ? "add" : "deduct"}">${positive ? "＋" : "−"}</div>
          <div class="activity-copy"><b>${positive ? "إضافة نقاط" : "خصم نقاط"}</b><small>${esc(t.reason)} · ${dateFmt(t.created_at)}</small></div>
          <div class="activity-points ${positive ? "add" : "deduct"}">${positive ? "+" : ""}${t.delta} نقطة</div>
        </div>`;
      }).join("") || '<div class="empty-state">لا توجد عمليات نقاط مسجلة حتى الآن.</div>';

      $("loginScreen").classList.add("hidden");
      $("appShell").classList.remove("hidden");
    } catch (e) {
      loginMessage.textContent = e.message || "تعذر جلب البيانات. حاولي مرة أخرى.";
    } finally {
      $("enterBtn").disabled = false;
      $("enterBtn").innerHTML = 'عرض نقاطي <span>←</span>';
    }
  }

  $("enterBtn").addEventListener("click", enter);
  $("phoneInput").addEventListener("keydown", e => { if (e.key === "Enter") enter(); });
  $("logoutBtn").addEventListener("click", () => {
    $("appShell").classList.add("hidden");
    $("loginScreen").classList.remove("hidden");
    $("phoneInput").value = "";
    loginMessage.textContent = "";
    $("phoneInput").focus();
  });
})();