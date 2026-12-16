# SwitchCraft

SwitchCraft is a browser-based toolkit for network engineers. Generate network configurations, divide subnets and estimate transfer times without installing specialist desktop software.

## Tools

### Extreme Networks
- **VOSS VLAN & VRRP Builder:** Generate VLAN and I-SID configurations, including VRRP, VRFs, DHCP relay and Layer 2-only configurations.
- **VOSS Flex-UNI Ports:** Disable auto-sense, enable Flex-UNI and assign untagged ports to an I-SID. Import CSV entries and group generated commands under switch DNS-name headers.

### Palo Alto Networks
- **PAN-OS Security Policies:** Author rules manually or import a CSV, then generate XML, REST API or Terraform output.
- **PAN-OS Subinterfaces:** Define Layer 3 subinterfaces manually or through CSV, including IPv4/IPv6, ARP, NDP and DDNS settings, with configuration and Terraform output.

### Network Tools
- **Subnet Slicer:** Divide subnets by VLAN count, target mask or IP range, with CSV and NetBox-ready export options and a hand-off to the VOSS VLAN & VRRP Builder.
- **Throughput Calculator:** Estimate single-stream transfer times using data size, bandwidth, latency, overhead, packet loss and fixed or auto-tuned TCP windows, with bottleneck and bandwidth-delay-product results.

Generated configurations should be reviewed against your device models, software versions and network requirements before use. SwitchCraft generates output; it does not connect to or configure your devices.

## Run locally

### Requirements
- Node.js 20 or a newer supported LTS release, with npm.
- Git, if cloning the repository. Alternatively, download and extract the ZIP from GitHub's **Code → Download ZIP** menu.
- An internet connection for the initial dependency installation.

### Get the source

On the GitHub repository page, choose **Code → HTTPS** and copy the repository URL. Replace `<repository-url>` below with that URL:

```sh
git clone <repository-url> switchcraft
cd switchcraft
npm ci
npm run dev
```

If you downloaded a ZIP instead, open a terminal in the extracted folder and run `npm ci` followed by `npm run dev`.

Open **http://localhost:8080** in your browser. If that port is already in use, use the address printed in the terminal. Keep the terminal running; press **Ctrl+C** to stop the server.

The development server reloads the page as you edit the source files. It listens on network interfaces by default; to restrict it to your own machine, use:

```sh
npm run dev -- --host 127.0.0.1
```

### Pull updates

If you cloned the repository and have no uncommitted local changes, stop the server and run:

```sh
git pull --ff-only
npm ci
npm run dev
```

Save or commit your local changes before pulling. ZIP downloads do not support `git pull`; download a fresh ZIP to get updates.

## Build and host the static site

Create an optimized production version:

```sh
npm run build
```

The generated website is in **`dist/`**. Serve the contents of this folder with any static web server, such as Nginx, Apache or a static hosting service. Node.js is needed to build the project, not to serve the resulting files. No application server or database is required by the current tools.

To check the production version locally:

```sh
npm run preview -- --host 127.0.0.1
```

Open the address printed in the terminal (normally **http://127.0.0.1:4173**). This preview server is for checking the build, not for public production hosting. Do not open `dist/index.html` directly as a local file.

The site uses hash-based navigation, such as `/#/voss-flex-uni`, so a static host does not need special page-routing rewrites.

### GitHub Pages

The included `.github/workflows/deploy.yml` builds and deploys the site when changes are pushed to `main`. In the repository's **Settings → Pages**, select **GitHub Actions** as the deployment source.

If hosting your own copy, replace or remove `public/CNAME`, which currently contains `switchcraft.pjl.org.uk`. Update the site URLs and social-preview image URLs in `index.html` for your own address before building. Relative asset paths support both a GitHub Pages project path and a custom domain.

## CSV handling

CSV imports are read in the browser and held in the current tool's page memory, rather than uploaded to a shared application server. Leaving the tool or refreshing clears its working entries. Original CSV files, downloaded configurations and copied text can still remain on your computer or in clipboard history.

## Technology

React, TypeScript, Vite, Tailwind CSS and shadcn/ui.
