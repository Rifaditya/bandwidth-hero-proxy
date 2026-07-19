const express = require('express');
const axios = require('axios');
const sharp = require('sharp');

const app = express();

app.enable('trust proxy');

// 1. Landing Page Handler (shown when no ?url= parameter is provided)
app.get('/', (req, res, next) => {
  const { url } = req.query;
  if (!url) {
    res.setHeader('Content-Type', 'text/html');
    return res.send(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Bandwidth Hero Proxy</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            background: #0f172a;
            color: #f8fafc;
            display: flex;
            align-items: center;
            justify-content: center;
            height: 100vh;
            margin: 0;
          }
          .card {
            background: #1e293b;
            padding: 2.5rem;
            border-radius: 1rem;
            box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.3);
            text-align: center;
            max-width: 480px;
            border: 1px solid #334155;
          }
          h1 {
            color: #38bdf8;
            margin-top: 0;
            font-size: 1.8rem;
          }
          p {
            color: #94a3b8;
            line-height: 1.6;
            font-size: 0.95rem;
          }
          .status {
            display: inline-block;
            background: #10b981;
            color: white;
            padding: 0.25rem 0.75rem;
            border-radius: 9999px;
            font-size: 0.875rem;
            font-weight: 600;
            margin-top: 1rem;
          }
          code {
            background: #0f172a;
            padding: 0.2rem 0.4rem;
            border-radius: 0.25rem;
            color: #e2e8f0;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          }
        </style>
      </head>
      <body>
        <div class="card">
          <h1>Bandwidth Hero Proxy</h1>
          <p>Your image compression proxy is up and running on Vercel!</p>
          <p>Copy this page's URL and paste it into the <strong>Data Compression Service</strong> field in your Bandwidth Hero / Bandwidth Guardian browser extension settings.</p>
          <span class="status">Active</span>
        </div>
      </body>
      </html>
    `);
  }
  next();
});

// 2. Authentication Middleware (runs only if BHERO_LOGIN and BHERO_PASSWORD environment variables are set)
app.get('/', (req, res, next) => {
  const login = process.env.BHERO_LOGIN;
  const password = process.env.BHERO_PASSWORD;
  
  if (login && password) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Basic ')) {
      res.setHeader('WWW-Authenticate', 'Basic realm="Bandwidth Hero Proxy"');
      return res.status(401).send('Authentication required');
    }
    
    try {
      const token = authHeader.split(' ')[1];
      const credentials = Buffer.from(token, 'base64').toString('ascii').split(':');
      const user = credentials[0];
      const pass = credentials[1];
      
      if (user !== login || pass !== password) {
        res.setHeader('WWW-Authenticate', 'Basic realm="Bandwidth Hero Proxy"');
        return res.status(401).send('Access denied');
      }
    } catch (e) {
      return res.status(400).send('Invalid authorization format');
    }
  }
  
  next();
});

// 3. Parameter Parsing & Sanitization Middleware
app.get('/', (req, res, next) => {
  let { url, quality, grayscale, bw, jpg, jpeg, max_width } = req.query;
  
  if (Array.isArray(url)) {
    url = url[url.length - 1];
  }
  
  if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) {
    return res.status(400).send('Invalid URL format. Must start with http:// or https://');
  }

  req.params.url = url;
  
  // Quality parsing: default to 40
  let q = parseInt(quality || req.query.l, 10);
  if (isNaN(q) || q < 1 || q > 100) {
    q = 40;
  }
  req.params.quality = q;
  
  // Grayscale / Black and White parsing
  req.params.grayscale = grayscale === '1' || bw === '1';
  
  // Output format: WebP by default, JPEG if jpg=1 or jpeg=1
  req.params.format = (jpg === '1' || jpeg === '1') ? 'jpeg' : 'webp';
  
  // Optional max width resizing
  let mw = parseInt(max_width, 10);
  req.params.maxWidth = (!isNaN(mw) && mw > 0) ? mw : null;

  next();
});

// 4. Proxy & Compression Request Handler
app.get('/', async (req, res) => {
  const { url, quality, grayscale, format, maxWidth } = req.params;

  try {
    // Forward relevant request headers and spoof Referer/Origin to bypass hotlink blocks
    const headers = {};
    if (req.headers['user-agent']) headers['User-Agent'] = req.headers['user-agent'];
    if (req.headers['cookie']) headers['Cookie'] = req.headers['cookie'];
    if (req.headers['accept']) headers['Accept'] = req.headers['accept'];

    try {
      const originUrl = new URL(url);
      headers['Referer'] = originUrl.origin + '/';
      headers['Origin'] = originUrl.origin;
    } catch (urlErr) {
      if (req.headers['referer']) headers['Referer'] = req.headers['referer'];
    }

    // Fetch the origin image as a binary buffer
    const response = await axios.get(url, {
      headers,
      responseType: 'arraybuffer',
      timeout: 10000,
      maxRedirects: 5,
      validateStatus: (status) => status >= 200 && status < 300,
    });

    const contentType = response.headers['content-type'] || '';
    
    // Non-image files are redirected to origin directly
    if (!contentType.startsWith('image/')) {
      return res.redirect(302, url);
    }

    // Process image buffer using sharp
    let transform = sharp(response.data);
    
    if (grayscale) {
      transform = transform.grayscale();
    }

    if (maxWidth) {
      const metadata = await transform.metadata();
      if (metadata.width && metadata.width > maxWidth) {
        transform = transform.resize({ width: maxWidth });
      }
    }

    let outputBuffer;
    if (format === 'jpeg') {
      outputBuffer = await transform.jpeg({ quality, progressive: true }).toBuffer();
      res.setHeader('Content-Type', 'image/jpeg');
    } else {
      // webp format
      outputBuffer = await transform.webp({ quality, effort: 2 }).toBuffer();
      res.setHeader('Content-Type', 'image/webp');
    }

    // Write headers and send compressed image
    res.setHeader('Content-Length', outputBuffer.length);
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=604800, stale-while-revalidate=86400');
    res.setHeader('Access-Control-Allow-Origin', '*');
    
    return res.status(200).send(outputBuffer);

  } catch (err) {
    console.error(`Error processing ${url}: ${err.message}`);
    // If fetching or processing fails, redirect to the original image so it still displays
    try {
      return res.redirect(302, url);
    } catch (redirectError) {
      return res.status(500).send('Error proxying image');
    }
  }
});

app.get('/favicon.ico', (req, res) => res.status(204).end());

// Export application for Vercel
module.exports = app;

// Listen locally if file is run directly
if (require.main === module) {
  const PORT = process.env.PORT || 8080;
  app.listen(PORT, () => {
    console.log(`Bandwidth Hero Proxy local server listening on http://localhost:${PORT}`);
  });
}
