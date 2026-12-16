# Architecture rules

- Do not restore the legacy externally hosted GPT Engineer script in `index.html`; it is not required for GitHub Pages hosting and unnecessarily contacts a third-party host.

- Resolve VRRP round-robin starts and independent odd/even VLAN-ID masters through `computeMasterSwitch` for both table and CLI output; preserve per-VLAN overrides and reset unavailable choices to their defaults when the cluster shrinks.

- Keep throughput conversions and validation in `src/lib/throughputUtils.ts`; estimate a single TCP stream with min(usable link rate, advertised window / RTT, Mathis packet-loss limit) plus one startup RTT. Support fixed and auto-tuned advertised windows, use decimal data/bandwidth units and explicitly binary MiB windows, and show the bottleneck, BDP and assumptions beside results.

- PAN-OS manual rule drafts require explicit entries for rule name, zones, addresses and App-ID before CSV normalization; broad-scope fields stay blank with a greyed "any" hint rather than a pre-filled value, and warnings stay in the draft helpers so they never mutate authored values or generated output.
- Keep the PAN-OS illustrative example separate from the authored rule collection so it cannot enter generated outputs.
- Resolve VOSS VRFs per VLAN with a shared GlobalRouter fallback; associate named VRFs before interface addresses and scope DHCP paths to that VRF, leaving Layer 2-only output unchanged. Named VRFs must already exist because creating them requires additional fabric settings.
- Read VOSS CSV columns by normalized headers and decode quoted cells; detect UTF-7 from encoded VLAN headers and decode before parsing, preserving ordinary UTF-8 and positional headerless imports so optional columns and spreadsheet encoding cannot shift fields.- VOSS MLT/SMLT accepts multiple comma or space separated IDs (1-512, deduplicated, invalid entries dropped); each valid ID emits its own `vlan mlt <vlan> <id>` line in both VRRP and Layer 2-only output.
- PAN-OS subinterfaces: UI forms and CSV rows both become string drafts validated by `parseSubinterfaceDraft` in `src/lib/panosInterfaceUtils.ts`, so blank CSV cells get the same defaults and checks as the form.

- Keep native PAN-OS subinterface Terraform generation in `src/lib/panosInterfaceTerraform.ts`; use per-interface virtual-router attachments, group shared zone/logical-router memberships, warn to import/merge existing objects, and provide separate direct-firewall vsys assignment commands because the provider only imports vsys through template locations.
- Keep VOSS Flex-UNI port parsing, validation and command generation in `src/lib/vossFlexUniUtils.ts`; each entry pairs a port list with one I-SID and every action is an independent toggle, so the page only renders drafts and never builds commands itself.
- Flex-UNI CSV imports validate atomically through the shared helpers; group DNS names case-insensitively in first-seen order and scope port conflicts per switch. Switch names appear only as `#` headers, keeping device identity out of CLI commands.

- Subnet Slicer renders one editable results table in `SubnetResult`; pass its resolved VLAN IDs and names to NetBox exports and the VOSS hand-off so rows, downloads and imported configs stay aligned. VOSS validates imported rows by its device rules rather than silently renumbering or renaming them.
