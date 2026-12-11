(() => {
  // 1. 阅读进度条与导航高亮联动
  const progressEl = document.getElementById("readingProgress");
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));
  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  function updateScrollUI() {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
    if (progressEl) progressEl.style.width = `${progress}%`;

    let currentId = "";
    sections.forEach((sec) => {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= 120) currentId = `#${sec.id}`;
    });
    navLinks.forEach((link) => {
      link.classList.toggle("active", link.getAttribute("href") === currentId);
    });
  }

  window.addEventListener("scroll", updateScrollUI, { passive: true });
  updateScrollUI();

  // 2. PRD & 架构 Tab 切换
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabPanels = document.querySelectorAll(".tab-panel");

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.tab;
      tabBtns.forEach((b) => b.classList.toggle("active", b === btn));
      tabPanels.forEach((p) => p.classList.toggle("active", p.id === targetId));
    });
  });

  // 3. Badcase 分类筛选
  const filterPills = document.querySelectorAll(".filter-pill");
  const badcaseCards = document.querySelectorAll(".badcase-card");

  filterPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const filter = pill.dataset.filter;
      filterPills.forEach((p) => p.classList.toggle("active", p === pill));
      badcaseCards.forEach((card) => {
        const match = filter === "all" || card.dataset.category === filter;
        card.classList.toggle("hidden", !match);
      });
    });
  });

  // 4. 交互式多 Agent 路由模拟 Demo
  const SCENARIOS = {
    multi: {
      query: "明天去上海穿什么，顺便帮我查下北京到上海早上的高铁票",
      steps: [
        {
          title: "Step 1 · AIAgentRouter 复合意图拆解",
          meta: "180ms · A2A Router",
          type: "default",
          desc: "识别到 2 个跨业务子意图，按 AgentCard 技能边界生成 2 个并行 A2A Task。",
          code: JSON.stringify(
            {
              intents: ["weather_query", "ticket_query"],
              dispatch: ["WeatherAgent", "TicketAgent"],
              mode: "parallel_then_merge",
            },
            null,
            2
          ),
        },
        {
          title: "Step 2 · 天气 Agent 调用 Weather MCP Server",
          meta: "420ms · MCP (SSE)",
          type: "default",
          desc: "通过标准 MCP 协议请求和风天气 API 并经格式化工具清洗。",
          code: JSON.stringify(
            {
              mcp_tool: "qweather.get_forecast",
              args: { city: "上海", date: "2026-12-11" },
              result: { temp: "7°C ~ 14°C", weather: "多云转小雨", wind: "东北风3级" },
            },
            null,
            2
          ),
        },
        {
          title: "Step 3 · 票务 Agent 调用 Ticket MCP Server",
          meta: "360ms · MCP (stdio)",
          type: "default",
          desc: "通过 Pydantic 校验出发地/目的地/时段参数后查询业务库车次。",
          code: JSON.stringify(
            {
              mcp_tool: "ticket.search_trains",
              args: { origin: "北京南", destination: "上海虹桥", date: "2026-12-11", time_window: "07:00-10:00" },
              result: [
                { train: "G1", depart: "07:00", arrive: "11:29", duration: "4h29m", seat_2nd: "有票" },
                { train: "G3", depart: "08:00", arrive: "12:28", duration: "4h28m", seat_2nd: "余 12 张" },
              ],
            },
            null,
            2
          ),
        },
        {
          title: "Step 4 · 忠实度校验与最终响应聚合",
          meta: "290ms · Aggregator",
          type: "success",
          desc: "校验数据来源均来自工具返回，无编造信息，合并生成结构化出行建议。",
        },
      ],
      reply:
        "已为你同步查询明天（12月11日）上海天气与早班高铁信息：\n\n1. 上海天气与穿衣建议\n• 天气：多云转小雨，7°C ~ 14°C，东北风 3 级。\n• 建议：体感湿冷，推荐「保暖内搭 + 防风外套/轻薄羽绒服」，并随身携带折叠伞。\n\n2. 北京南 → 上海虹桥（早班推荐）\n• G1（07:00 - 11:29，4小时29分）：二等座有票\n• G3（08:00 - 12:28，4小时28分）：二等座余 12 张\n\n如需根据明天小雨天气顺便规划上海室内优先的一日行程，可以直接告诉我！",
    },
    itinerary: {
      query: "下周去青岛玩两天，如果遇到下雨帮我安排室内优先的休闲行程",
      steps: [
        {
          title: "Step 1 · AIAgentRouter 路由分发",
          meta: "150ms · A2A Router",
          type: "default",
          desc: "命中「行程业务 Agent」，触发 Query Rewrite 注入“室内优先 / 休闲”约束标签。",
          code: JSON.stringify(
            {
              target_agent: "ItineraryAgent",
              rewritten_query: "青岛 2日游 休闲 室内展馆 避雨攻略",
              days: 2,
            },
            null,
            2
          ),
        },
        {
          title: "Step 2 · 行程 MCP Server + Milvus 向量检索（RAG）",
          meta: "310ms · Milvus Top-K",
          type: "default",
          desc: "从私有旅行攻略向量库召回高相关性室内景点与动线片段，过滤露天海浴项目。",
          code: JSON.stringify(
            {
              collection: "travel_guides_cn",
              top_k: 4,
              matched_docs: [
                "青岛啤酒博物馆（室内恒温·约2.5h）",
                "德国总督楼旧址博物馆（室内历史建筑）",
                "海信探索中心 / 青岛海洋科技馆",
                "台东步行街室内美食城与市南老城咖啡动线",
              ],
            },
            null,
            2
          ),
        },
        {
          title: "Step 3 · 行程编排与动线合理性检查",
          meta: "340ms · Reflection",
          type: "success",
          desc: "按地理区域聚类（市北区 → 市南区），避免跨区折返，生成分时段行程表。",
        },
      ],
      reply:
        "已结合 Milvus 私有攻略库为你生成「青岛 2 日雨天室内优先休闲行程」：\n\nDay 1 · 百年工业与老城人文（室内串联）\n• 上午：青岛啤酒博物馆（室内核心展馆 + 原浆体验，约 2.5 小时）\n• 下午：德国总督楼旧址博物馆 → 大学路沿线复古书店/咖啡馆避雨小憩\n• 晚上：台东室内商圈品尝本地海鲜锅贴与特色小吃\n\nDay 2 · 海洋科普与海景咖啡\n• 上午：青岛海底世界 / 海洋科技馆（全程室内观景）\n• 下午：奥帆中心室内观海咖啡厅 + 万象城休闲购物返程\n\n如果你确定了具体出发日期，我可以顺手调用和风天气确认精确降雨时段。",
    },
    missing: {
      query: "帮我查一下这周末去杭州的高铁票",
      steps: [
        {
          title: "Step 1 · AIAgentRouter 识别票务意图",
          meta: "140ms · A2A Router",
          type: "default",
          desc: "命中 TicketAgent，提取目的地为「杭州」、相对时间为「这周末（2026-12-12）」。",
        },
        {
          title: "Step 2 · Pydantic 参数完整性校验拦截",
          meta: "25ms · Schema Guard",
          type: "warn",
          desc: "检测到必填槽位 origin（出发城市）缺失，主动拦截 MCP 调用，触发反问澄清策略。",
          code: JSON.stringify(
            {
              schema: "TicketSearchParams",
              parsed: { origin: null, destination: "杭州", date: "2026-12-12" },
              validation_error: "Missing required field: origin",
              action: "ASK_CLARIFICATION",
            },
            null,
            2
          ),
        },
      ],
      reply:
        "好的，帮你查本周末（12月12日/13日）去杭州的高铁票！\n\n为了给你精准的实时车次，还需要确认一下：\n1. 请问你的出发城市是哪里？（例如：北京 / 上海 / 南京）\n2. 你更倾向周六（12月12日）还是周日（12月13日）出发？\n\n告诉我后我马上调用票务服务为你查询！",
    },
    fallback: {
      query: "查一下明天拉萨的实时气温和紫外线指数（模拟 API 超时）",
      steps: [
        {
          title: "Step 1 · AIAgentRouter 路由至天气 Agent",
          meta: "130ms · A2A Router",
          type: "default",
          desc: "识别为单意图天气查询，分发至 WeatherAgent。",
        },
        {
          title: "Step 2 · 调用 Weather MCP Server 超时触发熔断",
          meta: "5002ms · Timeout Error",
          type: "warn",
          desc: "和风天气外部 API 超过 5s 未响应，捕获异常并阻断模型自由编造温度。",
          code: JSON.stringify(
            {
              mcp_tool: "qweather.get_forecast",
              args: { city: "拉萨", date: "2026-12-11" },
              status: "TIMEOUT_FALLBACK",
              policy: "NO_FABRICATED_REALTIME_DATA",
            },
            null,
            2
          ),
        },
        {
          title: "Step 3 · 降级兜底策略输出",
          meta: "180ms · Fallback Guard",
          type: "success",
          desc: "如实告知实时接口暂不可用，提供 12 月高原常规季节建议与重试引导。",
        },
      ],
      reply:
        "抱歉，当前实时天气服务（和风天气接口）响应超时，暂时无法获取明天拉萨的精确实时气温与紫外线数值。\n\n【季节参考与防坑提示】\n• 拉萨 12 月通常昼夜温差极大（夜间可低于 0°C，午间阳光充足但紫外线极强）。\n• 建议准备防风羽绒服、保湿用品以及高倍防晒霜/墨镜。\n\n你可以稍后点击重试，我再为你拉取最新实时预报（为确保准确，我不会编造实时气象数据）。",
    },
  };

  const chatMessages = document.getElementById("chatMessages");
  const traceBody = document.getElementById("traceBody");
  const demoStatus = document.getElementById("demoStatus");
  const presetBtns = document.querySelectorAll(".preset-btn");
  const chatForm = document.getElementById("chatForm");
  const chatInput = document.getElementById("chatInput");
  const resetDemoBtn = document.getElementById("resetDemoBtn");

  let activeTimers = [];

  function clearTimers() {
    activeTimers.forEach((t) => clearTimeout(t));
    activeTimers = [];
  }

  function appendMessage(role, text) {
    const div = document.createElement("div");
    div.className = `msg ${role === "user" ? "msg-user" : "msg-bot"}`;
    div.textContent = text;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function appendTraceStep(step) {
    const el = document.createElement("div");
    el.className = `trace-step ${step.type === "success" ? "step-success" : ""} ${step.type === "warn" ? "step-warn" : ""}`;
    el.innerHTML = `
      <div class="trace-step-head">
        <span class="trace-step-title">${step.title}</span>
        <span class="trace-step-meta">${step.meta}</span>
      </div>
      <div class="trace-step-desc">${step.desc}</div>
      ${step.code ? `<pre class="trace-code">${step.code}</pre>` : ""}
    `;
    traceBody.appendChild(el);
    traceBody.scrollTop = traceBody.scrollHeight;
  }

  function runScenario(key, customQuery) {
    const scenario = SCENARIOS[key];
    if (!scenario) return;

    clearTimers();
    presetBtns.forEach((b) => b.classList.toggle("active", b.dataset.scenario === key));
    appendMessage("user", customQuery || scenario.query);
    traceBody.innerHTML = "";
    demoStatus.textContent = "A2A 路由执行中...";

    let delay = 220;
    scenario.steps.forEach((step) => {
      const t = setTimeout(() => {
        appendTraceStep(step);
      }, delay);
      activeTimers.push(t);
      delay += 420;
    });

    const finalTimer = setTimeout(() => {
      appendMessage("bot", scenario.reply);
      demoStatus.textContent = "执行完成";
    }, delay + 120);
    activeTimers.push(finalTimer);
  }

  presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => runScenario(btn.dataset.scenario));
  });

  chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = chatInput.value.trim();
    if (!val) return;
    chatInput.value = "";

    // 简单关键词路由匹配到对应演示脚本
    if (val.includes("超时") || val.includes("拉萨")) {
      runScenario("fallback", val);
    } else if ((val.includes("天气") || val.includes("穿")) && (val.includes("票") || val.includes("高铁"))) {
      runScenario("multi", val);
    } else if (val.includes("行程") || val.includes("攻略") || val.includes("玩")) {
      runScenario("itinerary", val);
    } else if (val.includes("票") || val.includes("高铁") || val.includes("机票")) {
      runScenario("missing", val);
    } else {
      runScenario("multi", val);
    }
  });

  resetDemoBtn.addEventListener("click", () => {
    clearTimers();
    presetBtns.forEach((b) => b.classList.remove("active"));
    demoStatus.textContent = "待命中";
    chatMessages.innerHTML = `
      <div class="msg msg-bot">
        对话已重置。点击上方 4 个测试场景，即可再次查看 <strong>A2A 路由 + MCP 工具调用</strong> 完整执行轨迹。
      </div>
    `;
    traceBody.innerHTML = `
      <div class="trace-empty">
        <strong style="color:var(--primary);margin-bottom:6px;">等待触发 Agent 执行链路</strong>
        <span>点击左侧任意预设场景后，这里将分步可视化展示：<br />意图拆解 → A2A 路由分发 → MCP Server JSON 调用 → 结果聚合</span>
      </div>
    `;
  });
})();
