export interface HelpContent {
  title: string;
  overview: string;
  quickSteps: string[];
  tips: string[];
  appVersion?: string;
}

export const DEFAULT_HELP_CONTENT: HelpContent = {
  title: 'Screen Help',
  overview: 'Use this screen to search, review, and manage data for the selected function.',
  quickSteps: [
    'Review required fields for the current page.',
    'Run the primary action for the page (Search, Save, Compare, or Open).',
    'Use filters and detail links to narrow results.'
  ],
  tips: [
    'Use Settings to personalize defaults.',
    'Use right-click actions in result tables when available.'
  ]
};

export const HELP_CONTENT_BY_ROUTE: Array<{ routePrefix: string; content: HelpContent }> = [
  {
    routePrefix: '/dashboard',
    content: {
      title: 'Dashboard Help',
      overview: 'Dashboard shows high-level activity and quick status indicators across major workflows.',
      quickSteps: [
        'Review summary cards and trend indicators.',
        'Use widget links to navigate to detail screens.',
        'Return to this page to re-check current activity.'
      ],
      tips: ['Use Dashboard as a quick starting point before drilling into specific tabs.']
    }
  },
  {
    routePrefix: '/summary',
    content: {
      title: 'Transmissions Help',
      overview: 'Transmissions lets you review transmission-level (ISA-IEA) activity and statuses.',
      quickSteps: [
        'Set date/time, transaction type, mode, and disposition, then click Search.',
        'Use Search fields to narrow results and sort columns from the table header.',
        'Right-click a transmission row to open related actions, including raw X12 view.'
      ],
      tips: ['Start broad, then narrow with search fields and filter text.',
      'Use Active Search Fields chips to confirm applied criteria.',
      'Export is available when results are present.']
    }
  },
  {
    routePrefix: '/transaction/transaction-settings',
    content: {
      title: 'Transaction Settings Help',
      overview: 'This screen has two setup areas: User defaults (landing page, default transaction/mode, time window, row count, auto-logout) and transaction field configuration (display/search fields by transaction and mode).',
      quickSteps: [
        'Update User Configuration values and click Save Configuration.',
        'Select transaction + mode, then move fields between Available and Selected lists.',
        'Use Save For Session for temporary changes, or Save As Defaults to persist changes across sessions.'
      ],
      tips: [
        'Batch and RealTime settings are configured separately.',
        'Use Reset Settings to return to default values.'
      ]
    }
  },
  {
    routePrefix: '/transaction/transaction-details',
    content: {
      title: 'Transaction Details Help',
      overview: 'Displays detailed information for a single transaction.',
      quickSteps: [
        'Review high-level transaction attributes and status at the top of the page.',
        'Scroll down to review transaction X12 and generated response/result sections.',
        'Use bottom actions to open full X12 (ISA-IEA) and related results for this transaction.'
      ],
      tips: ['Use Ctrl+F in the browser to quickly locate segment names or values.']
    }
  },
  {
    routePrefix: '/transaction',
    content: {
      title: 'Transactions Help',
      overview: 'Search and review transaction-level activity by date/time, mode, transaction type, and disposition.',
      quickSteps: [
        'Set search criteria and click Search.',
        'Use right-click on a row to open details, workflow (for supported statuses), or full X12 actions.',
        'Sort columns from header controls and use filter text to narrow visible rows.'
      ],
      tips: ['Batch/RealTime options depend on transaction type.',
      'Available search fields and display columns are configured in Settings.',
      'Export is available when results are present.']
    }
  },
  {
    routePrefix: '/workflow/workflowDetails',
    content: {
      title: 'Workflow Details Help',
      overview: 'Workflow Details shows a selected workflow step-by-step with context and error details.',
      quickSteps: [
        'Open a workflow record from Workflow list.',
        'Review stage/state transitions and status updates.',
        'Open associated validation/error details when available.'
      ],
      tips: ['Keep workflow filters aligned with your parent search for faster navigation.']
    }
  },
  {
    routePrefix: '/workflow/workflowHistory',
    content: {
      title: 'Workflow History Help',
      overview: 'Workflow History tracks historical changes and events for workflows.',
      quickSteps: [
        'Select or confirm workflow context.',
        'Review chronological events.',
        'Use date/status filters to narrow troubleshooting scope.'
      ],
      tips: ['Sort by latest events first during investigations.']
    }
  },
  {
    routePrefix: '/workflow/rdpValidationErrors',
    content: {
      title: 'RDP Validation Errors Help',
      overview: 'Review validation failures and error details for troubleshooting.',
      quickSteps: [
        'Click an error on the left to select the rejected segment.',
        'Read error code/message and affected fields.',
        'Return to the source workflow/transaction to correct data.'
      ],
      tips: ['Focus on the first blocking error before secondary errors.']
    }
  },
  {
    routePrefix: '/workflow',
    content: {
      title: 'Workflow Help',
      overview: 'Workflow helps monitor processing states, assignments, and exceptions.',
      quickSteps: [
        'Apply filters for date, status, mode, and/or type.',
        'Search and review matching workflows.',
        'Open details (errors) and history for selected rows.'
      ],
      tips: ['Use quick date presets first, then narrow as needed.',
      'Use the assign action to take ownership of selected workflows.',
      'Use left-side checkboxes for multi-select actions.']
    }
  },
  {
    routePrefix: '/TradingPartners/tpIds/tp-links',
    content: {
      title: 'TP Links Help',
      overview: 'Manage links associated with a TPID.',
      quickSteps: [
        'Open TP Links from a TP ID.',
        'Add/edit/remove links as required.',
        'Use bulk add for larger updates when needed.'
      ],
      tips: ['Validate link values before saving, especially for bulk updates.']
    }
  },
  {
    routePrefix: '/TradingPartners/tpIds',
    content: {
      title: 'TPID Help',
      overview: 'TPID screen manages IDs for the selected Trading Partner and lets you drill into TP Links.',
      quickSteps: [
        'Open a Trading Partner and navigate to its TPIDs list.',
        'Add, edit, or deactivate TPIDs as needed.',
        'Use the TP Links action on a TPID row to manage link-level details.'
      ],
      tips: [
        'Keep TPID values unique and consistent with external system mappings.',
        'After TPID updates, review related TP Links for completeness.'
      ]
    }
  },
  {
    routePrefix: '/TradingPartners',
    content: {
      title: 'Trading Partners Help',
      overview: 'Create and maintain Trading Partners, TPIDs, and related setup information.',
      quickSteps: [
        'Search and select a trading partner.',
        'Add or edit partner details.',
        'Use TPID and TP Links drill-downs to manage identifiers and links.'
      ],
      tips: ['Keep partner naming conventions consistent for easier search and support.']
    }
  },
  {
    routePrefix: '/search',
    content: {
      title: 'Search Help',
      overview: 'Run cross-domain searches and navigate to matching records.',
      quickSteps: [
        'Choose search type and enter search terms.',
        'Run search and inspect results.',
        'Open linked records for details.'
      ],
      tips: ['Use specific keywords to produce clean results.']
    }
  },
  {
    routePrefix: '/x12-viewer',
    content: {
      title: 'X12 Viewer + Validator Help',
      overview: 'Upload and inspect X12 payloads with validation checks.',
      quickSteps: [
        'Load an X12 file or content.',
        'Review parsed segments/elements.',
        'Address validation warnings/errors shown by the tool.'
      ],
      tips: ['Use the same separators as source file for best readability.']
    }
  },
  {
    routePrefix: '/x12-compare',
    content: {
      title: 'X12 Comparison Help',
      overview: 'Compare one file pair or multiple files across folders and inspect differences.',
      quickSteps: [
        'Select mode: one pair or multiple folders.',
        'Choose files/folders and optional compare settings.',
        'Run Compare, then open detail rows for the full diff.'
      ],
      tips: ['Use ignore fields for known-volatile values like timestamps.']
    }
  },
  {
    routePrefix: '/pdf-reader',
    content: {
      title: 'PDF Reader Help',
      overview: 'Open and view PDF documents related to X12 standards or any PDF file on the laptop.',
      quickSteps: [
        'Load or select the document.',
        'Navigate pages and zoom as needed.',
        'Return to the source screen when review is complete.'
      ],
      tips: ['Use browser zoom controls for quick readability adjustments.']
    }
  }
];