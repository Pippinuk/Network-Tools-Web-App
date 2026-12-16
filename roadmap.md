# Subnet Slicer to VOSS hand-off

- [x] Carry displayed VLAN IDs and names into VOSS without regenerating them.
- [x] Add an export icon to the Export results heading.
- [x] Verify names, defaults, device validation, exports and hand-off behaviour.

# Subnet Slicer VLAN naming

- [x] Match the export heading font and size to NetBox CSV Export.
- [x] Add explicit bulk prefix naming while preserving individual edits and NetBox export names.
- [x] Verify naming, excluded IDs, exports and heading styles with tests and browser checks.

# Throughput initial state

- [x] Hide estimates until a setting changes and clear them again on Reset.
- [x] Verify input, preset, window-mode and reset behaviour in the browser.

# Throughput Calculator precision

- [x] Add fixed and auto-tuned advertised-window modes with a 4 MiB default and practical presets.
- [x] Model link, window and Mathis packet-loss limits with visible bottleneck and BDP results.
- [x] Verify calculations, presets, validation, copy output and desktop/mobile behaviour.

# PAN-OS subinterface extensions

- [x] Add ARP, NDP and DDNS fields with shared UI/CSV validation and output.
- [x] Add Terraform output for firewall and Panorama targets.
- [x] Update tool descriptions and verify tests, downloads and browser behaviour.

# Flex-UNI CSV upload

- [x] Add switch-scoped validation, CSV template/import and grouped CLI output.
- [x] Add upload and editable switch names without changing manual defaults.
- [x] Verify unit tests, browser import, copy and downloads.

# VRRP first master switch

- [x] Add a first-master choice shared by table and CLI round-robin allocation.
- [x] Verify allocation, priorities, overrides and cluster-size changes with tests and browser checks.

# VRRP odd/even masters

- [x] Add independent odd/even master choices shared by table and CLI.
- [x] Verify VLAN-ID parity, priorities, overrides and cluster-size changes.

# Subnet Slicer clarity

- [x] Combine duplicate results into one editable table with expandable network details.
- [x] Group VLAN settings and clearly named exports in the same results panel.
- [x] Verify calculation modes, edits, downloads and mobile layout.
