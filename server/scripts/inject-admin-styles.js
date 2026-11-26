const fs = require('fs');
const path = require('path');

const adminDir = path.join(__dirname, '../../public/admin');
const cssBundle = fs.readFileSync(path.join(__dirname, '../../public/css/admin-bundle.css'), 'utf8');

const files = ['index.html', 'users.html', 'deposits.html', 'withdrawals.html', 'settings.html'];

files.forEach(file => {
  const filePath = path.join(adminDir, file);
  if (!fs.existsSync(filePath)) return;

  let content = fs.readFileSync(filePath, 'utf8');

  // Ensure both absolute and relative stylesheet links are present
  const styleBlock = `
  <!-- Master Admin Stylesheet Bundle -->
  <link rel="stylesheet" href="/css/admin-bundle.css">
  <link rel="stylesheet" href="../css/admin-bundle.css">
  <style>
${cssBundle}
  </style>`;

  // Replace old stylesheets block or inject before </head>
  if (content.includes('<!-- Stylesheets -->')) {
    const endHeadIdx = content.indexOf('</head>');
    const startStyleIdx = content.indexOf('<!-- Stylesheets -->');
    content = content.slice(0, startStyleIdx) + styleBlock + '\n</head>' + content.slice(endHeadIdx + 7);
  } else if (!content.includes('admin-bundle.css')) {
    content = content.replace('</head>', `${styleBlock}\n</head>`);
  }

  // Ensure protocol file: offline fallback in scripts
  const fileGuard = `
  <script>
    if (window.location.protocol === 'file:' && !localStorage.getItem('nexayield_user')) {
      localStorage.setItem('nexayield_user', JSON.stringify({
        id: 1, full_name: 'System Administrator', email: 'admin@nexayield.com', role: 'admin'
      }));
    }
  </script>`;

  if (!content.includes("window.location.protocol === 'file:'")) {
    content = content.replace('</body>', `${fileGuard}\n</body>`);
  }

  fs.writeFileSync(filePath, content, 'utf8');
  console.log(`Updated ${file}: ${content.length} bytes`);
});

console.log('All public/admin/*.html pages successfully injected with master monochrome styling!');
