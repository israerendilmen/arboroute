import type {
  AuthType,
  EdgeRelationType,
  EndpointStatus,
  Locale,
  ProjectType,
} from "../types/apitree.ts";

export interface Dictionary {
  brandTagline: string;
  nav: {
    features: string;
    studio: string;
    github: string;
    launchStudio: string;
    home: string;
  };
  landing: {
    badge: string;
    heroTitlePrefix: string;
    heroTitleAccent: string;
    heroSubtitle: string;
    primaryCta: string;
    secondaryCta: string;
    previewHint: string;
    previewSelected: string;
    featuresTitle: string;
    featuresSubtitle: string;
    features: Array<{ title: string; description: string }>;
    howTitle: string;
    steps: Array<{ title: string; description: string }>;
    ossTitle: string;
    ossSubtitle: string;
    ossCloneLabel: string;
    ossBadge: string;
    footerNote: string;
  };
  studio: {
    workspace: string;
    blankWorkspace: string;
    resetPreset: string;
    searchPlaceholder: string;
    views: {
      graph: string;
      tree: string;
      matrix: string;
      audit: string;
      diff: string;
    };
    undo: string;
    redo: string;
    share: string;
    shareCopied: string;
    commandPalette: string;
    newWorkspace: string;
    renameWorkspace: string;
    savedWorkspaces: string;
    presetsGroup: string;
    healthScore: string;
    legend: {
      title: string;
      all: string;
    };
    filters: {
      allServices: string;
      allProjects: string;
      allMethods: string;
      allStatuses: string;
      allTags: string;
      clear: string;
    };
    workspaceMeta: {
      title: string;
      version: string;
      description: string;
      saved: string;
      editTooltip: string;
    };
    presentation: {
      enter: string;
      exit: string;
      badge: string;
    };
    flow: {
      title: string;
      step: string;
      of: string;
      start: string;
      stop: string;
      play: string;
      pause: string;
      prev: string;
      next: string;
      syncAccum: string;
      asyncHop: string;
      stepOnCanvas: string;
    };
    add: string;
    addService: string;
    addEndpoint: string;
    addEdge: string;
    addProject: string;
    importExport: string;
    stats: {
      services: string;
      endpoints: string;
      edges: string;
      projects: string;
      deprecated: string;
    };
    canvas: {
      colServices: string;
      colEndpoints: string;
      colProjects: string;
      zoomIn: string;
      zoomOut: string;
      fit: string;
      reset: string;
      empty: string;
      clearSelection: string;
      clickHint: string;
      minimapJump: string;
      toggleMinimap: string;
      downloadSvg: string;
      downloadPng: string;
      endpointsCount: string;
      deprecatedBadge: string;
      addFirstService: string;
      importSpec: string;
      dropFilePrompt: string;
    };
    tree: {
      empty: string;
      depsIn: string;
      depsOut: string;
      projects: string;
      expandAll: string;
      collapseAll: string;
      addEndpointHere: string;
    };
    matrix: {
      endpoint: string;
      deprecatedWarning: string;
      toggleHint: string;
      empty: string;
      onlyDeprecatedInUse: string;
      exportCsv: string;
      csvDownloaded: string;
    };
    audit: {
      title: string;
      subtitle: string;
      scoreLabel: string;
      allFindings: string;
      critical: string;
      warning: string;
      info: string;
      healthyTitle: string;
      healthyBody: string;
      inspectNode: string;
      fixNode: string;
      simulatorTitle: string;
      simulatorSubtitle: string;
      selectEndpoint: string;
      upstreamCount: string;
      downstreamCount: string;
      impactedProjects: string;
      prodExposure: string;
      syncLatency: string;
      copyChecklist: string;
      copiedChecklist: string;
      copyAuditReport: string;
      copiedAuditReport: string;
      noEndpoints: string;
      traceTitle: string;
      traceEmpty: string;
      asyncHops: string;
      totalSync: string;
      coverageTitle: string;
      methodMix: string;
      authPosture: string;
      projectCoverage: string;
      docsCompleteness: string;
    };
    diff: {
      title: string;
      subtitle: string;
      copyReport: string;
      copiedReport: string;
      baseline: string;
      pasteBaseline: string;
      usingPasted: string;
      pastePlaceholder: string;
      compareButton: string;
      parseEmpty: string;
      parseError: string;
      breaking: string;
      warnings: string;
      added: string;
      modified: string;
      removed: string;
      allChanges: string;
      safeChanges: string;
      linksLabel: string;
      projectsLabel: string;
      projectsPrefix: string;
      endpointsShort: string;
      kinds: {
        added: string;
        removed: string;
        modified: string;
      };
      severities: {
        breaking: string;
        warning: string;
        safe: string;
      };
      emptyTitle: string;
      emptyBody: string;
    };
    toast: {
      duplicated: string;
      workspaceDeleted: string;
      svgDownloaded: string;
      pngDownloaded: string;
      sharedLoaded: string;
      readmeBadgeCopied: string;
      serviceCreated: string;
      serviceUpdated: string;
      serviceDeleted: string;
      endpointCreated: string;
      endpointUpdated: string;
      endpointDeleted: string;
      edgeAdded: string;
      edgeUpdated: string;
      edgeRemoved: string;
      workspaceMetaUpdated: string;
      csvDownloaded: string;
      auditReportCopied: string;
      projectCreated: string;
      projectUpdated: string;
      projectDeleted: string;
      imported: string;
      importFailed: string;
      duplicateWorkspace: string;
      deleteWorkspace: string;
    };
    confirm: {
      deleteWorkspaceTitle: string;
      deleteWorkspaceMessage: string;
      deleteServiceTitle: string;
      deleteEndpointTitle: string;
      deleteProjectTitle: string;
    };
    snippets: {
      title: string;
      copy: string;
      copied: string;
      curl: string;
      fetch: string;
      axios: string;
      python: string;
      go: string;
    };
    shortcuts: {
      title: string;
      hint: string;
      openPalette: string;
      focusSearch: string;
      undo: string;
      redo: string;
      editNode: string;
      togglePresentation: string;
      canvasZoom: string;
      openShortcuts: string;
      closeModal: string;
    };
    palette: {
      placeholder: string;
      noResults: string;
      actions: string;
      endpoints: string;
      services: string;
      projects: string;
      workspaces: string;
      toggleTheme: string;
      switchLanguage: string;
      copyShareLink: string;
      copyReadmeBadge: string;
      togglePresentation: string;
      downloadPng: string;
      editWorkspaceMeta: string;
    };
    inspector: {
      close: string;
      edit: string;
      delete: string;
      summary: string;
      auth: string;
      status: string;
      rateLimit: string;
      latency: string;
      owner: string;
      tags: string;
      viaCaller: string;
      baseUrl: string;
      environment: string;
      repo: string;
      notes: string;
      upstream: string;
      downstream: string;
      noDeps: string;
      addConnection: string;
      connectedProjects: string;
      consumedEndpoints: string;
      endpointsInService: string;
      impactedProjects: string;
      requestExample: string;
      responseExample: string;
      copy: string;
      copied: string;
      emptyTitle: string;
      emptyBody: string;
      confirmDelete: string;
    };
    modal: {
      cancel: string;
      save: string;
      create: string;
      serviceTitleNew: string;
      serviceTitleEdit: string;
      endpointTitleNew: string;
      endpointTitleEdit: string;
      edgeTitleNew: string;
      edgeTitleEdit: string;
      projectTitleNew: string;
      projectTitleEdit: string;
      name: string;
      baseUrl: string;
      owner: string;
      description: string;
      color: string;
      service: string;
      parentEndpoint: string;
      none: string;
      method: string;
      path: string;
      status: string;
      auth: string;
      rateLimit: string;
      latencyMs: string;
      summary: string;
      notes: string;
      tags: string;
      tagsPlaceholder: string;
      formatJson: string;
      validJson: string;
      invalidJson: string;
      duplicateEdgeError: string;
      requestExample: string;
      responseExample: string;
      fromEndpoint: string;
      toEndpoint: string;
      relation: string;
      label: string;
      asyncEdge: string;
      projectType: string;
      environment: string;
      repoUrl: string;
    };
    io: {
      title: string;
      tabImport: string;
      tabJson: string;
      tabOpenApi: string;
      tabSvg: string;
      tabTypes: string;
      tabMermaid: string;
      tabMarkdown: string;
      importHint: string;
      uploadFile: string;
      loadSample: string;
      loadSampleGraphql: string;
      loadSampleCurl: string;
      loadSampleAsyncApi: string;
      loadSampleHar: string;
      parsePreview: string;
      applyImport: string;
      detectedOpenApi: string;
      detectedPostman: string;
      detectedGraphql: string;
      detectedCurl: string;
      detectedAsyncApi: string;
      detectedHar: string;
      detectedNative: string;
      invalidJson: string;
      fileTooLarge: string;
      downloadJson: string;
      downloadOpenApi: string;
      downloadOpenApiYaml: string;
      jsonFormat: string;
      yamlFormat: string;
      downloadSvg: string;
      downloadPng: string;
      downloadTypes: string;
      downloadMarkdown: string;
      summaryServices: string;
      summaryEndpoints: string;
      summaryLinks: string;
      summaryProjects: string;
      dark: string;
      light: string;
      copyCode: string;
      copied: string;
      copyReadmeBadge: string;
      copiedReadmeBadge: string;
      readmeBadgeHint: string;
    };
  };
  enums: {
    status: Record<EndpointStatus, string>;
    auth: Record<AuthType, string>;
    relation: Record<EdgeRelationType, string>;
    projectType: Record<ProjectType, string>;
  };
}

export const dictionaries: Record<Locale, Dictionary> = {
  en: {
    brandTagline: "Interactive API topology & project impact map",
    nav: {
      features: "Features",
      studio: "Studio",
      github: "GitHub",
      launchStudio: "Launch Studio",
      home: "Home",
    },
    landing: {
      badge: "Open Source · Apache-2.0 · Zero Backend",
      heroTitlePrefix: "See every API branch,",
      heroTitleAccent: "dependency & connected project.",
      heroSubtitle:
        "Map your company's or your own APIs on an interactive tree canvas. Understand what each endpoint does, how routes call or trigger each other, and which projects break before you ship a change.",
      primaryCta: "Launch Studio",
      secondaryCta: "View on GitHub",
      previewHint: "Interactive preview — click any service, endpoint, or project to trace its blast radius.",
      previewSelected: "Selected",
      featuresTitle: "Everything teams need to read an API ecosystem",
      featuresSubtitle:
        "Built for developers, architects, and open-source maintainers who are tired of stale architecture diagrams.",
      features: [
        {
          title: "Branch & Dependency Topology",
          description:
            "Organize services on the left, nested endpoint branches in the middle, and interactive relation arcs for calls, triggers, auth checks, and async events.",
        },
        {
          title: "Health Audit & Breaking-Change Simulator",
          description:
            "Automatically catch deprecated routes still used by projects, circular dependencies, unauthenticated mutations, and slow sync chains — then copy a migration checklist.",
        },
        {
          title: "OpenAPI, Postman & cURL Import / Export",
          description:
            "Import OpenAPI 3.0/3.1, Swagger 2.0, Postman v2.1 collections, or raw cURL commands. Export portable ArboRoute JSON, OpenAPI 3.1, Mermaid, or Markdown catalogs.",
        },
        {
          title: "Cmd+K Palette, Undo/Redo & Shareable URLs",
          description:
            "Work locally with multi-workspace storage, full Undo/Redo history, instant Cmd+K navigation, and zero-backend compressed share links.",
        },
      ],
      howTitle: "How ArboRoute works",
      steps: [
        {
          title: "Import or define",
          description:
            "Start from a realistic preset, import an OpenAPI JSON file, or define services and endpoints directly inside Studio.",
        },
        {
          title: "Connect branches & projects",
          description:
            "Link inter-endpoint dependencies and attach your frontend, mobile, CLI, cron, or partner projects in the graph or matrix view.",
        },
        {
          title: "Inspect impact & share",
          description:
            "Spot deprecated routes still used by apps, inspect JSON payloads, and export clean Mermaid or JSON docs for your team.",
        },
      ],
      ossTitle: "Open source & built to be forked",
      ossSubtitle:
        "Run ArboRoute locally in seconds or deploy your own team instance on Vercel with built-in Web Analytics and Speed Insights.",
      ossCloneLabel: "Run locally",
      ossBadge: "Apache-2.0 Licensed · Next.js + TypeScript",
      footerNote: "Open-source API branch & dependency visualizer.",
    },
    studio: {
      workspace: "Workspace",
      blankWorkspace: "Blank Workspace",
      resetPreset: "Reset Preset",
      searchPlaceholder: "Search endpoints, paths, notes… (/)",
      views: {
        graph: "Tree Graph",
        tree: "Branch List",
        matrix: "Project Matrix",
        audit: "Audit",
        diff: "Diff",
      },
      undo: "Undo",
      redo: "Redo",
      share: "Share",
      shareCopied: "Copied link",
      commandPalette: "Command palette",
      newWorkspace: "New workspace",
      renameWorkspace: "Rename workspace",
      savedWorkspaces: "Saved workspaces",
      presetsGroup: "Presets",
      healthScore: "Health",
      legend: {
        title: "Relations",
        all: "All",
      },
      filters: {
        allServices: "All services",
        allProjects: "All projects",
        allMethods: "All methods",
        allStatuses: "All statuses",
        allTags: "All tags",
        clear: "Clear filters",
      },
      workspaceMeta: {
        title: "Workspace Details",
        version: "Version",
        description: "Description",
        saved: "Workspace details updated",
        editTooltip: "Edit workspace details",
      },
      presentation: {
        enter: "Presentation mode",
        exit: "Exit presentation",
        badge: "Presentation",
      },
      flow: {
        title: "Flow Trace",
        step: "Step",
        of: "of",
        start: "Start trace",
        stop: "Stop trace",
        play: "Play",
        pause: "Pause",
        prev: "Previous hop",
        next: "Next hop",
        syncAccum: "sync cumulative",
        asyncHop: "async",
        stepOnCanvas: "Step Flow on Canvas",
      },
      add: "Add",
      addService: "New Service",
      addEndpoint: "New Endpoint",
      addEdge: "New Connection",
      addProject: "New Project",
      importExport: "Import / Export",
      stats: {
        services: "Services",
        endpoints: "Endpoints",
        edges: "Dependencies",
        projects: "Projects",
        deprecated: "Deprecated",
      },
      canvas: {
        colServices: "API Services",
        colEndpoints: "Endpoint Branches",
        colProjects: "Connected Projects",
        zoomIn: "Zoom in",
        zoomOut: "Zoom out",
        fit: "Fit view",
        reset: "Reset 100%",
        empty: "No nodes match your current filters.",
        clearSelection: "Clear selection",
        clickHint: "Click any node to trace connections · Drag to pan · Scroll to zoom",
        minimapJump: "Click to jump viewport",
        toggleMinimap: "Toggle mini-map",
        downloadSvg: "Download SVG diagram",
        downloadPng: "Download PNG (2x)",
        endpointsCount: "endpoints",
        deprecatedBadge: "deprecated",
        addFirstService: "Add Service",
        importSpec: "Import Spec",
        dropFilePrompt: "Drop an OpenAPI JSON/YAML, Postman, GraphQL SDL, cURL, or ArboRoute JSON file to import",
      },
      tree: {
        empty: "No endpoints match your current filters.",
        depsIn: "in",
        depsOut: "out",
        projects: "projects",
        expandAll: "Expand all",
        collapseAll: "Collapse all",
        addEndpointHere: "Add endpoint to service",
      },
      matrix: {
        endpoint: "Endpoint",
        deprecatedWarning: "Deprecated endpoint still consumed by active project(s)",
        toggleHint: "Click any cell to link or unlink a project from an endpoint.",
        empty: "Add endpoints and projects to populate the matrix.",
        onlyDeprecatedInUse: "Only deprecated in use",
        exportCsv: "Export CSV",
        csvDownloaded: "Project matrix CSV exported",
      },
      audit: {
        title: "Architecture Health & Governance",
        subtitle:
          "Automated checks for deprecated routes still in use, circular dependencies, unauthenticated mutations, and slow sync chains.",
        scoreLabel: "Health Score",
        allFindings: "All",
        critical: "Critical",
        warning: "Warnings",
        info: "Info",
        healthyTitle: "All checks passed",
        healthyBody:
          "No governance or reliability issues were detected in this API tree.",
        inspectNode: "Inspect",
        fixNode: "Fix / Edit",
        simulatorTitle: "Breaking-Change & Deprecation Simulator",
        simulatorSubtitle:
          "Select any endpoint to preview its blast radius and generate a ready-to-paste migration checklist.",
        selectEndpoint: "Target endpoint",
        upstreamCount: "Upstream callers",
        downstreamCount: "Downstream deps",
        impactedProjects: "Affected projects",
        prodExposure: "Prod projects",
        syncLatency: "Sync latency chain",
        copyChecklist: "Copy Migration Checklist (MD)",
        copiedChecklist: "Checklist copied",
        copyAuditReport: "Copy Audit Report (MD)",
        copiedAuditReport: "Report copied",
        noEndpoints: "Add endpoints to run architecture audits.",
        traceTitle: "Execution & latency trace",
        traceEmpty: "No downstream call hops.",
        asyncHops: "async triggers",
        totalSync: "sync total",
        coverageTitle: "API Coverage & Posture Breakdown",
        methodMix: "HTTP Method Mix",
        authPosture: "Auth Posture",
        projectCoverage: "Project linkage coverage",
        docsCompleteness: "Documentation completeness",
      },
      diff: {
        title: "API Topology Diff & Breaking-Change Comparator",
        subtitle:
          "Compare a baseline snapshot against your active workspace to catch breaking removals, auth tightening, and deprecations before release.",
        copyReport: "Copy PR Diff Report (MD)",
        copiedReport: "Copied PR Report",
        baseline: "Baseline",
        pasteBaseline: "Paste baseline spec",
        usingPasted: "Using pasted spec",
        pastePlaceholder:
          "Paste baseline OpenAPI JSON/YAML, Postman JSON, GraphQL SDL, cURL, or ArboRoute JSON...",
        compareButton: "Compare pasted baseline",
        parseEmpty:
          "Paste a baseline OpenAPI JSON/YAML, Postman, GraphQL, cURL, or ArboRoute JSON spec.",
        parseError: "Could not parse baseline spec.",
        breaking: "Breaking",
        warnings: "Warnings",
        added: "Added",
        modified: "Modified",
        removed: "Removed",
        allChanges: "All changes",
        safeChanges: "Added / Safe",
        linksLabel: "Links",
        projectsLabel: "Projects",
        projectsPrefix: "Projects",
        endpointsShort: "ep",
        kinds: {
          added: "added",
          removed: "removed",
          modified: "modified",
        },
        severities: {
          breaking: "breaking",
          warning: "warning",
          safe: "safe",
        },
        emptyTitle: "No differences in this filter",
        emptyBody:
          "Baseline and current topologies match for the selected severity.",
      },
      toast: {
        duplicated: "Workspace duplicated",
        workspaceDeleted: "Workspace deleted",
        svgDownloaded: "SVG diagram downloaded",
        pngDownloaded: "PNG (2x) diagram downloaded",
        sharedLoaded: "Loaded shared snapshot",
        readmeBadgeCopied: "README badge Markdown copied",
        serviceCreated: "Service created",
        serviceUpdated: "Service updated",
        serviceDeleted: "Service deleted",
        endpointCreated: "Endpoint created",
        endpointUpdated: "Endpoint updated",
        endpointDeleted: "Endpoint deleted",
        edgeAdded: "Connection added",
        edgeUpdated: "Connection updated",
        edgeRemoved: "Connection removed",
        workspaceMetaUpdated: "Workspace details updated",
        csvDownloaded: "Project matrix CSV downloaded",
        auditReportCopied: "Audit report Markdown copied",
        projectCreated: "Project created",
        projectUpdated: "Project updated",
        projectDeleted: "Project deleted",
        imported: "Imported workspace",
        importFailed: "Could not import dropped file",
        duplicateWorkspace: "Duplicate workspace",
        deleteWorkspace: "Delete custom workspace",
      },
      confirm: {
        deleteWorkspaceTitle: "Delete workspace?",
        deleteWorkspaceMessage:
          "Remove this custom workspace from local storage? This cannot be undone.",
        deleteServiceTitle: "Delete service?",
        deleteEndpointTitle: "Delete endpoint?",
        deleteProjectTitle: "Delete project?",
      },
      snippets: {
        title: "Code snippets",
        copy: "Copy",
        copied: "Copied",
        curl: "cURL",
        fetch: "Fetch TS",
        axios: "Axios",
        python: "Python",
        go: "Go",
      },
      shortcuts: {
        title: "Keyboard shortcuts",
        hint: "Press Esc to close this dialog.",
        openPalette: "Open command palette",
        focusSearch: "Focus endpoint search",
        undo: "Undo last edit",
        redo: "Redo edit",
        editNode: "Edit service, endpoint, or project",
        togglePresentation: "Toggle presentation mode",
        canvasZoom: "Zoom canvas / Fit view",
        openShortcuts: "Show keyboard shortcuts",
        closeModal: "Close active dialog or menu",
      },
      palette: {
        placeholder: "Type a command, endpoint path, service, or project…",
        noResults: "No matching commands or nodes.",
        actions: "Quick Actions",
        endpoints: "Endpoints",
        services: "Services",
        projects: "Connected Projects",
        workspaces: "Workspaces & Presets",
        toggleTheme: "Toggle Light / Dark theme",
        switchLanguage: "Switch language (EN / TR)",
        copyShareLink: "Copy shareable URL",
        copyReadmeBadge: "Copy README Badge (Markdown)",
        togglePresentation: "Toggle Presentation Mode",
        downloadPng: "Download PNG (2x)",
        editWorkspaceMeta: "Edit Workspace Details",
      },
      inspector: {
        close: "Close",
        edit: "Edit",
        delete: "Delete",
        summary: "Summary",
        auth: "Auth",
        status: "Status",
        rateLimit: "Rate limit",
        latency: "Avg latency",
        owner: "Owner",
        tags: "Tags",
        viaCaller: "via caller",
        baseUrl: "Base URL",
        environment: "Environment",
        repo: "Repository",
        notes: "Notes",
        upstream: "Upstream callers",
        downstream: "Downstream dependencies",
        noDeps: "None linked yet.",
        addConnection: "Link dependency",
        connectedProjects: "Connected projects",
        consumedEndpoints: "Consumed endpoints",
        endpointsInService: "Endpoints in service",
        impactedProjects: "Projects depending on this service",
        requestExample: "Request example",
        responseExample: "Response example",
        copy: "Copy",
        copied: "Copied",
        emptyTitle: "Select a node",
        emptyBody:
          "Click any service, endpoint, or connected project on the canvas to inspect details, trace dependencies, and edit links.",
        confirmDelete: "Delete this item and its related links?",
      },
      modal: {
        cancel: "Cancel",
        save: "Save changes",
        create: "Create",
        serviceTitleNew: "Create API Service",
        serviceTitleEdit: "Edit API Service",
        endpointTitleNew: "Create Endpoint",
        endpointTitleEdit: "Edit Endpoint",
        edgeTitleNew: "Connect Endpoints",
        edgeTitleEdit: "Edit Connection",
        projectTitleNew: "Create Connected Project",
        projectTitleEdit: "Edit Connected Project",
        name: "Name",
        baseUrl: "Base URL",
        owner: "Owner team",
        description: "Description",
        color: "Accent color",
        service: "Service",
        parentEndpoint: "Parent endpoint branch",
        none: "None (root)",
        method: "HTTP Method",
        path: "Path",
        status: "Status",
        auth: "Authentication",
        rateLimit: "Rate limit",
        latencyMs: "Avg latency (ms)",
        summary: "Purpose / Summary",
        notes: "Implementation notes",
        tags: "Tags (comma-separated)",
        tagsPlaceholder: "critical, pci, public",
        formatJson: "Format JSON",
        validJson: "Valid JSON",
        invalidJson: "Invalid JSON",
        duplicateEdgeError: "This exact dependency already exists.",
        requestExample: "Request JSON example (optional)",
        responseExample: "Response JSON example (optional)",
        fromEndpoint: "Source endpoint",
        toEndpoint: "Target endpoint",
        relation: "Relationship",
        label: "Custom label (optional)",
        asyncEdge: "Async / event-driven (dashed line)",
        projectType: "Project type",
        environment: "Environment",
        repoUrl: "Repository URL (optional)",
      },
      io: {
        title: "Import & Export",
        tabImport: "Import",
        tabJson: "ArboRoute JSON",
        tabOpenApi: "OpenAPI 3.1",
        tabSvg: "SVG / PNG",
        tabTypes: "TS Types",
        tabMermaid: "Mermaid",
        tabMarkdown: "Markdown",
        importHint:
          "Paste OpenAPI 3.0/3.1 (JSON or YAML), Swagger 2.0, Postman v2.1 JSON, GraphQL SDL, cURL command(s), or ArboRoute JSON — or upload a file.",
        uploadFile: "Upload file",
        loadSample: "Sample OpenAPI",
        loadSampleGraphql: "Sample GraphQL",
        loadSampleCurl: "Sample cURL",
        loadSampleAsyncApi: "Sample AsyncAPI",
        loadSampleHar: "Sample HAR",
        parsePreview: "Preview import",
        applyImport: "Load into Studio",
        detectedOpenApi: "Detected OpenAPI/Swagger spec",
        detectedPostman: "Detected Postman Collection",
        detectedGraphql: "Detected GraphQL SDL",
        detectedCurl: "Detected cURL command(s)",
        detectedAsyncApi: "Detected AsyncAPI event spec",
        detectedHar: "Detected HAR network capture",
        detectedNative: "Detected ArboRoute document",
        invalidJson: "Invalid JSON/YAML, GraphQL SDL, or unrecognized cURL input.",
        fileTooLarge: "File exceeds 2 MB limit.",
        downloadJson: "Download JSON",
        downloadOpenApi: "Download OpenAPI 3.1",
        downloadOpenApiYaml: "Download OpenAPI YAML",
        jsonFormat: "JSON",
        yamlFormat: "YAML",
        downloadSvg: "Download SVG",
        downloadPng: "Download PNG (2x)",
        downloadTypes: "Download .ts",
        downloadMarkdown: "Download Markdown",
        summaryServices: "services",
        summaryEndpoints: "endpoints",
        summaryLinks: "links",
        summaryProjects: "projects",
        dark: "Dark",
        light: "Light",
        copyCode: "Copy",
        copied: "Copied",
        copyReadmeBadge: "Copy README Badge",
        copiedReadmeBadge: "Badge copied",
        readmeBadgeHint: "Paste this badge into your repository's README to open this live topology in ArboRoute:",
      },
    },
    enums: {
      status: {
        active: "Active",
        beta: "Beta",
        deprecated: "Deprecated",
        planned: "Planned",
      },
      auth: {
        none: "Public",
        bearer: "Bearer JWT",
        "api-key": "API Key",
        oauth2: "OAuth 2.0",
        "webhook-sig": "Webhook HMAC",
        internal: "Internal mTLS",
      },
      relation: {
        calls: "calls",
        triggers: "triggers",
        authenticates: "authenticates",
        "reads-from": "reads from",
        publishes: "publishes",
      },
      projectType: {
        web: "Web App",
        mobile: "Mobile App",
        service: "Backend Service",
        cli: "CLI Tool",
        partner: "Partner SDK",
        cron: "Worker / Cron",
      },
    },
  },
  tr: {
    brandTagline: "Etkileşimli API topolojisi ve proje etki haritası",
    nav: {
      features: "Özellikler",
      studio: "Stüdyo",
      github: "GitHub",
      launchStudio: "Stüdyoyu Aç",
      home: "Ana Sayfa",
    },
    landing: {
      badge: "Açık Kaynak · Apache-2.0 · Sunucusuz",
      heroTitlePrefix: "Tüm API dallarını,",
      heroTitleAccent: "bağlantıları ve projeleri tek bakışta gör.",
      heroSubtitle:
        "Firmaların veya kendi API'lerinin dallarını etkileşimli bir ağaç tuvalinde haritala. Hangi uç ne işe yarıyor, hangi uç hangisini tetikliyor ve bir değişiklikte hangi projeler etkileniyor anında incele.",
      primaryCta: "Stüdyoyu Başlat",
      secondaryCta: "GitHub'da Gör",
      previewHint: "Canlı önizleme — bağlantıları ve etki alanını izlemek için herhangi bir servis, uç veya projeye tıkla.",
      previewSelected: "Seçili",
      featuresTitle: "Bir API ekosistemini okumak için ihtiyacın olan her şey",
      featuresSubtitle:
        "Güncel kalmayan statik diyagramlardan sıkılan geliştiriciler, mimarlar ve açık kaynak ekipleri için tasarlandı.",
      features: [
        {
          title: "Dal ve Bağımlılık Topolojisi",
          description:
            "Solda servisler, ortada iç içe uç dalları; çağrı, tetikleme, kimlik doğrulama ve asenkron olay akışları için filtrelenebilir bağlantı eğrileri.",
        },
        {
          title: "Sağlık Denetimi ve Kırıcı Değişiklik Simülatörü",
          description:
            "Hâlâ kullanılan deprecated uçları, döngüsel bağımlılıkları, korumasız yazma uçlarını ve yavaş senkron zincirleri otomatik yakala; geçiş listesi kopyala.",
        },
        {
          title: "OpenAPI, Postman ve cURL İçe / Dışa Aktarma",
          description:
            "OpenAPI 3.0/3.1, Swagger 2.0, Postman v2.1 koleksiyonu veya cURL komutlarını içe aktar. JSON, OpenAPI 3.1, Mermaid ve Markdown katalog dışa aktar.",
        },
        {
          title: "Cmd+K Paleti, Geri/İleri Al ve Paylaşım Linki",
          description:
            "Çoklu çalışma alanı, tam Geri/İleri Al geçmişi, hızlı Cmd+K komut paleti ve sunucusuz sıkıştırılmış paylaşım bağlantılarıyla tarayıcıda çalış.",
        },
      ],
      howTitle: "ArboRoute nasıl çalışır?",
      steps: [
        {
          title: "İçe aktar veya tanımla",
          description:
            "Hazır örnek mimarilerden biriyle başla, OpenAPI JSON yükle ya da Stüdyo içinde kendi servis ve uçlarını ekle.",
        },
        {
          title: "Dalları ve projeleri bağla",
          description:
            "Uçlar arası bağımlılıkları çiz; web, mobil, CLI, cron veya partner projelerini ağaç ya da matris görünümünden eşleştir.",
        },
        {
          title: "Etkileri analiz et ve paylaş",
          description:
            "Projelerin hâlâ kullandığı kullanımdan kalkmış (deprecated) uçları yakala, JSON örneklerini incele ve Mermaid/JSON olarak paylaş.",
        },
      ],
      ossTitle: "Açık kaynak ve geliştirilmeye hazır",
      ossSubtitle:
        "ArboRoute'u saniyeler içinde yerelde çalıştır ya da yerleşik Vercel Analytics ve Speed Insights ile kendi ekibin için yayınla.",
      ossCloneLabel: "Yerelde çalıştır",
      ossBadge: "Apache-2.0 Lisanslı · Next.js + TypeScript",
      footerNote: "Açık kaynak API dal ve bağımlılık görselleştiricisi.",
    },
    studio: {
      workspace: "Çalışma Alanı",
      blankWorkspace: "Boş Alan",
      resetPreset: "Örneği Sıfırla",
      searchPlaceholder: "Uç, yol veya not ara… (/)",
      views: {
        graph: "Ağaç Grafiği",
        tree: "Dal Listesi",
        matrix: "Proje Matrisi",
        audit: "Denetim",
        diff: "Karşılaştır",
      },
      undo: "Geri al",
      redo: "İleri al",
      share: "Paylaş",
      shareCopied: "Bağlantı kopyalandı",
      commandPalette: "Komut paleti",
      newWorkspace: "Yeni çalışma alanı",
      renameWorkspace: "Alanı yeniden adlandır",
      savedWorkspaces: "Kayıtlı alanlar",
      presetsGroup: "Hazır örnekler",
      healthScore: "Sağlık",
      legend: {
        title: "İlişkiler",
        all: "Tümü",
      },
      filters: {
        allServices: "Tüm servisler",
        allProjects: "Tüm projeler",
        allMethods: "Tüm metotlar",
        allStatuses: "Tüm durumlar",
        allTags: "Tüm etiketler",
        clear: "Filtreleri temizle",
      },
      workspaceMeta: {
        title: "Çalışma Alanı Bilgileri",
        version: "Sürüm",
        description: "Açıklama",
        saved: "Çalışma alanı bilgileri güncellendi",
        editTooltip: "Çalışma alanı bilgilerini düzenle",
      },
      presentation: {
        enter: "Sunum modu",
        exit: "Sunumdan çık",
        badge: "Sunum",
      },
      flow: {
        title: "Akış İzi",
        step: "Adım",
        of: "/",
        start: "Akışı başlat",
        stop: "Akışı durdur",
        play: "Oynat",
        pause: "Duraklat",
        prev: "Önceki adım",
        next: "Sonraki adım",
        syncAccum: "senkron toplam",
        asyncHop: "asenkron",
        stepOnCanvas: "Akışı Tuvalde Adımla",
      },
      add: "Ekle",
      addService: "Yeni Servis",
      addEndpoint: "Yeni Uç",
      addEdge: "Yeni Bağlantı",
      addProject: "Yeni Proje",
      importExport: "İçe / Dışa Aktar",
      stats: {
        services: "Servis",
        endpoints: "Uç",
        edges: "Bağlantı",
        projects: "Proje",
        deprecated: "Kullanımdan kalkmış",
      },
      canvas: {
        colServices: "API Servisleri",
        colEndpoints: "Uç Dalları",
        colProjects: "Bağlı Projeler",
        zoomIn: "Yakınlaştır",
        zoomOut: "Uzaklaştır",
        fit: "Sığdır",
        reset: "100% Sıfırla",
        empty: "Filtrelerle eşleşen düğüm bulunamadı.",
        clearSelection: "Seçimi temizle",
        clickHint: "Bağlantıları izlemek için düğüme tıkla · Sürükle: kaydır · Kaydır: yakınlaştır",
        minimapJump: "Görünümü taşımak için tıkla",
        toggleMinimap: "Mini-haritayı aç/kapat",
        downloadSvg: "SVG diyagramı indir",
        downloadPng: "PNG (2x) indir",
        endpointsCount: "uç",
        deprecatedBadge: "kullanımdan kalktı",
        addFirstService: "Servis Ekle",
        importSpec: "Şema İçe Aktar",
        dropFilePrompt: "İçe aktarmak için OpenAPI JSON/YAML, Postman, GraphQL SDL, cURL veya ArboRoute JSON dosyası bırak",
      },
      tree: {
        empty: "Filtrelerle eşleşen uç bulunamadı.",
        depsIn: "giriş",
        depsOut: "çıkış",
        projects: "proje",
        expandAll: "Tümünü aç",
        collapseAll: "Tümünü kapat",
        addEndpointHere: "Servise uç ekle",
      },
      matrix: {
        endpoint: "Uç",
        deprecatedWarning: "Kullanımdan kalkmış bu uç hâlâ aktif proje(ler) tarafından kullanılıyor",
        toggleHint: "Bir projeyi uca bağlamak veya kaldırmak için hücreye tıkla.",
        empty: "Matrisi görmek için uç ve proje ekle.",
        onlyDeprecatedInUse: "Sadece kullanılan deprecated",
        exportCsv: "CSV İndir",
        csvDownloaded: "Proje matrisi CSV indirildi",
      },
      audit: {
        title: "Mimari Sağlık ve Yönetişim Denetimi",
        subtitle:
          "Aktif kullanılan deprecated uçlar, döngüsel bağımlılıklar, kimlik doğrulamasız yazma uçları ve yavaş senkron zincirler için otomatik denetim.",
        scoreLabel: "Sağlık Skoru",
        allFindings: "Tümü",
        critical: "Kritik",
        warning: "Uyarı",
        info: "Bilgi",
        healthyTitle: "Tüm kontroller geçti",
        healthyBody:
          "Bu API ağacında yönetişim veya güvenilirlik sorunu tespit edilmedi.",
        inspectNode: "İncele",
        fixNode: "Düzenle",
        simulatorTitle: "Kırıcı Değişiklik ve Geçiş Simülatörü",
        simulatorSubtitle:
          "Etki alanını görmek ve kopyalanabilir geçiş kontrol listesi üretmek için bir uç seç.",
        selectEndpoint: "Hedef uç",
        upstreamCount: "Üst çağıran",
        downstreamCount: "Alt bağımlılık",
        impactedProjects: "Etkilenen proje",
        prodExposure: "Prod proje",
        syncLatency: "Senkron gecikme zinciri",
        copyChecklist: "Geçiş Listesini Kopyala (MD)",
        copiedChecklist: "Liste kopyalandı",
        copyAuditReport: "Denetim Raporunu Kopyala (MD)",
        copiedAuditReport: "Rapor kopyalandı",
        noEndpoints: "Mimari denetim için uç ekle.",
        traceTitle: "Çalışma ve gecikme izi",
        traceEmpty: "Alt çağrı adımı yok.",
        asyncHops: "asenkron tetik",
        totalSync: "senkron toplam",
        coverageTitle: "API Kapsamı ve Güvenlik Dağılımı",
        methodMix: "HTTP Metot Dağılımı",
        authPosture: "Kimlik Doğrulama Dağılımı",
        projectCoverage: "Proje bağlantı kapsamı",
        docsCompleteness: "Dokümantasyon tamlığı",
      },
      diff: {
        title: "API Topoloji Karşılaştırıcı (Diff)",
        subtitle:
          "Yayın öncesi kırıcı kaldırmaları, sıkılaşan kimlik doğrulamayı ve kullanımdan kalkmış uç geçişlerini yakalamak için bir temel şemayı aktif çalışma alanıyla kıyasla.",
        copyReport: "PR Diff Raporunu Kopyala (MD)",
        copiedReport: "PR Raporu Kopyalandı",
        baseline: "Temel şema",
        pasteBaseline: "Temel şema yapıştır",
        usingPasted: "Yapıştırılan şema aktif",
        pastePlaceholder:
          "Temel OpenAPI JSON/YAML, Postman JSON, GraphQL SDL, cURL veya ArboRoute JSON yapıştır...",
        compareButton: "Yapıştırılan şemayla kıyasla",
        parseEmpty:
          "OpenAPI JSON/YAML, Postman, GraphQL, cURL veya ArboRoute JSON şeması yapıştır.",
        parseError: "Temel şema ayrıştırılamadı.",
        breaking: "Kırıcı",
        warnings: "Uyarı",
        added: "Eklenen",
        modified: "Değişen",
        removed: "Silinen",
        allChanges: "Tüm değişiklikler",
        safeChanges: "Eklenen / Güvenli",
        linksLabel: "Bağlantılar",
        projectsLabel: "Projeler",
        projectsPrefix: "Projeler",
        endpointsShort: "uç",
        kinds: {
          added: "eklendi",
          removed: "silindi",
          modified: "değişti",
        },
        severities: {
          breaking: "kırıcı",
          warning: "uyarı",
          safe: "güvenli",
        },
        emptyTitle: "Bu filtrede fark yok",
        emptyBody:
          "Seçilen önem derecesinde temel ve mevcut topolojiler birebir aynı.",
      },
      toast: {
        duplicated: "Çalışma alanı çoğaltıldı",
        workspaceDeleted: "Çalışma alanı silindi",
        svgDownloaded: "SVG diyagramı indirildi",
        pngDownloaded: "PNG (2x) diyagram indirildi",
        sharedLoaded: "Paylaşılan şema yüklendi",
        readmeBadgeCopied: "README rozeti kopyalandı",
        serviceCreated: "Servis oluşturuldu",
        serviceUpdated: "Servis güncellendi",
        serviceDeleted: "Servis silindi",
        endpointCreated: "Uç oluşturuldu",
        endpointUpdated: "Uç güncellendi",
        endpointDeleted: "Uç silindi",
        edgeAdded: "Bağlantı eklendi",
        edgeUpdated: "Bağlantı güncellendi",
        edgeRemoved: "Bağlantı kaldırıldı",
        workspaceMetaUpdated: "Çalışma alanı bilgileri güncellendi",
        csvDownloaded: "Proje matrisi CSV indirildi",
        auditReportCopied: "Denetim raporu kopyalandı",
        projectCreated: "Proje oluşturuldu",
        projectUpdated: "Proje güncellendi",
        projectDeleted: "Proje silindi",
        imported: "Çalışma alanı içe aktarıldı",
        importFailed: "Bırakılan dosya içe aktarılamadı",
        duplicateWorkspace: "Çalışma alanını çoğalt",
        deleteWorkspace: "Özel alanı sil",
      },
      confirm: {
        deleteWorkspaceTitle: "Çalışma alanı silinsin mi?",
        deleteWorkspaceMessage:
          "Bu özel çalışma alanı yerel depolamadan kaldırılsın mı? Bu işlem geri alınamaz.",
        deleteServiceTitle: "Servis silinsin mi?",
        deleteEndpointTitle: "Uç silinsin mi?",
        deleteProjectTitle: "Proje silinsin mi?",
      },
      snippets: {
        title: "Kod örnekleri",
        copy: "Kopyala",
        copied: "Kopyalandı",
        curl: "cURL",
        fetch: "Fetch TS",
        axios: "Axios",
        python: "Python",
        go: "Go",
      },
      shortcuts: {
        title: "Klavye kısayolları",
        hint: "Pencereyi kapatmak için Esc tuşuna bas.",
        openPalette: "Komut paletini aç",
        focusSearch: "Uç aramaya odaklan",
        undo: "Son işlemi geri al",
        redo: "İşlemi ileri al",
        editNode: "Servis, uç veya projeyi düzenle",
        togglePresentation: "Sunum modunu aç/kapat",
        canvasZoom: "Tuvali yakınlaştır / Sığdır",
        openShortcuts: "Klavye kısayollarını göster",
        closeModal: "Açık pencere veya menüyü kapat",
      },
      palette: {
        placeholder: "Komut, uç yolu, servis veya proje ara…",
        noResults: "Eşleşen komut veya düğüm bulunamadı.",
        actions: "Hızlı Eylemler",
        endpoints: "Uçlar",
        services: "Servisler",
        projects: "Bağlı Projeler",
        workspaces: "Alanlar ve Örnekler",
        toggleTheme: "Açık / Koyu temayı değiştir",
        switchLanguage: "Dili değiştir (EN / TR)",
        copyShareLink: "Paylaşılabilir bağlantıyı kopyala",
        copyReadmeBadge: "README Rozeti Kopyala (Markdown)",
        togglePresentation: "Sunum Modunu Aç/Kapat",
        downloadPng: "PNG (2x) İndir",
        editWorkspaceMeta: "Çalışma Alanı Bilgilerini Düzenle",
      },
      inspector: {
        close: "Kapat",
        edit: "Düzenle",
        delete: "Sil",
        summary: "Özet",
        auth: "Kimlik",
        status: "Durum",
        rateLimit: "Hız sınırı",
        latency: "Ort. gecikme",
        owner: "Sorumlu ekip",
        tags: "Etiketler",
        viaCaller: "çağıran üzerinden",
        baseUrl: "Temel URL",
        environment: "Ortam",
        repo: "Depo",
        notes: "Notlar",
        upstream: "Üst çağıranlar",
        downstream: "Alt bağımlılıklar",
        noDeps: "Henüz bağlantı yok.",
        addConnection: "Bağlantı ekle",
        connectedProjects: "Bağlı projeler",
        consumedEndpoints: "Kullanılan uçlar",
        endpointsInService: "Servisteki uçlar",
        impactedProjects: "Bu servise bağlı projeler",
        requestExample: "İstek örneği",
        responseExample: "Yanıt örneği",
        copy: "Kopyala",
        copied: "Kopyalandı",
        emptyTitle: "Bir düğüm seç",
        emptyBody:
          "Detayları görmek, bağımlılıkları izlemek ve proje bağlantılarını düzenlemek için tuvalden bir servis, uç veya projeye tıkla.",
        confirmDelete: "Bu öğe ve ilişkili bağlantıları silinsin mi?",
      },
      modal: {
        cancel: "İptal",
        save: "Kaydet",
        create: "Oluştur",
        serviceTitleNew: "API Servisi Oluştur",
        serviceTitleEdit: "API Servisini Düzenle",
        endpointTitleNew: "Uç Oluştur",
        endpointTitleEdit: "Ucu Düzenle",
        edgeTitleNew: "Uçları Bağla",
        edgeTitleEdit: "Bağlantıyı Düzenle",
        projectTitleNew: "Bağlı Proje Oluştur",
        projectTitleEdit: "Bağlı Projeyi Düzenle",
        name: "Ad",
        baseUrl: "Temel URL",
        owner: "Sorumlu ekip",
        description: "Açıklama",
        color: "Vurgu rengi",
        service: "Servis",
        parentEndpoint: "Üst uç dalı",
        none: "Yok (kök)",
        method: "HTTP Metodu",
        path: "Yol (Path)",
        status: "Durum",
        auth: "Kimlik doğrulama",
        rateLimit: "Hız sınırı",
        latencyMs: "Ort. gecikme (ms)",
        summary: "Amaç / Özet",
        notes: "Uygulama notları",
        tags: "Etiketler (virgülle ayır)",
        tagsPlaceholder: "kritik, odeme, genel",
        formatJson: "JSON Biçimlendir",
        validJson: "Geçerli JSON",
        invalidJson: "Geçersiz JSON",
        duplicateEdgeError: "Bu bağımlılık bağlantısı zaten mevcut.",
        requestExample: "İstek JSON örneği (opsiyonel)",
        responseExample: "Yanıt JSON örneği (opsiyonel)",
        fromEndpoint: "Kaynak uç",
        toEndpoint: "Hedef uç",
        relation: "İlişki türü",
        label: "Özel etiket (opsiyonel)",
        asyncEdge: "Asenkron / olay tabanlı (kesikli çizgi)",
        projectType: "Proje türü",
        environment: "Ortam",
        repoUrl: "Repo URL (opsiyonel)",
      },
      io: {
        title: "İçe ve Dışa Aktar",
        tabImport: "İçe Aktar",
        tabJson: "ArboRoute JSON",
        tabOpenApi: "OpenAPI 3.1",
        tabSvg: "SVG / PNG",
        tabTypes: "TS Tipleri",
        tabMermaid: "Mermaid",
        tabMarkdown: "Markdown",
        importHint:
          "OpenAPI 3.0/3.1 (JSON veya YAML), Swagger 2.0, Postman v2.1 JSON, GraphQL SDL, cURL komutu veya ArboRoute JSON yapıştır — ya da dosya yükle.",
        uploadFile: "Dosya yükle",
        loadSample: "Örnek OpenAPI",
        loadSampleGraphql: "Örnek GraphQL",
        loadSampleCurl: "Örnek cURL",
        loadSampleAsyncApi: "Örnek AsyncAPI",
        loadSampleHar: "Örnek HAR",
        parsePreview: "Önizle",
        applyImport: "Stüdyoya Yükle",
        detectedOpenApi: "OpenAPI/Swagger şeması algılandı",
        detectedPostman: "Postman Collection algılandı",
        detectedGraphql: "GraphQL SDL algılandı",
        detectedCurl: "cURL komutu algılandı",
        detectedAsyncApi: "AsyncAPI olay şeması algılandı",
        detectedHar: "HAR ağ kaydı algılandı",
        detectedNative: "ArboRoute belgesi algılandı",
        invalidJson: "Geçersiz JSON/YAML, GraphQL SDL veya tanınmayan cURL girdisi.",
        fileTooLarge: "Dosya 2 MB sınırını aşıyor.",
        downloadJson: "JSON İndir",
        downloadOpenApi: "OpenAPI 3.1 İndir",
        downloadOpenApiYaml: "OpenAPI YAML İndir",
        jsonFormat: "JSON",
        yamlFormat: "YAML",
        downloadSvg: "SVG İndir",
        downloadPng: "PNG (2x) İndir",
        downloadTypes: ".ts İndir",
        downloadMarkdown: "Markdown İndir",
        summaryServices: "servis",
        summaryEndpoints: "uç",
        summaryLinks: "bağlantı",
        summaryProjects: "proje",
        dark: "Koyu",
        light: "Açık",
        copyCode: "Kopyala",
        copied: "Kopyalandı",
        copyReadmeBadge: "README Rozeti Kopyala",
        copiedReadmeBadge: "Rozet kopyalandı",
        readmeBadgeHint: "Bu rozeti reponun README dosyasına yapıştırarak canlı topolojiyi ArboRoute'ta aç:",
      },
    },
    enums: {
      status: {
        active: "Aktif",
        beta: "Beta",
        deprecated: "Kullanımdan kalkmış",
        planned: "Planlanan",
      },
      auth: {
        none: "Açık",
        bearer: "Bearer JWT",
        "api-key": "API Anahtarı",
        oauth2: "OAuth 2.0",
        "webhook-sig": "Webhook HMAC",
        internal: "İç mTLS",
      },
      relation: {
        calls: "çağırır",
        triggers: "tetikler",
        authenticates: "doğrular",
        "reads-from": "okur",
        publishes: "yayınlar",
      },
      projectType: {
        web: "Web Uygulaması",
        mobile: "Mobil Uygulama",
        service: "Arka Uç Servisi",
        cli: "CLI Aracı",
        partner: "Partner SDK",
        cron: "Worker / Cron",
      },
    },
  },
};
