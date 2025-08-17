# LLMS.TXT Interceptor Worker

A Cloudflare Worker that automatically intercepts requests ending in `llms.txt` and generates the content on-demand using the LLM-TXT Generator service.

## 🎯 Purpose

This worker allows any website to automatically serve `llms.txt` files without manually creating them. When a user requests `https://example.com/llms.txt`, the worker:

1. Intercepts the request
2. Extracts the base URL (`https://example.com/`)
3. Forwards it to the LLM-TXT Generator service
4. Returns the generated `llms.txt` content

All other requests are passed through normally to avoid circular logic.

## 🏗️ Architecture

```mermaid
sequenceDiagram
    participant U as User
    participant CF as Cloudflare Zone
    participant W as Worker
    participant G as LLM-TXT Generator

    U->>CF: GET https://example.com/llms.txt
    CF->>W: Intercept llms.txt request
    W->>W: Extract base URL (https://example.com/)
    W->>G: POST /api/generate with URL
    G->>G: Fetch & analyze content
    G->>G: Generate llms.txt
    G->>W: Return markdown content
    W->>CF: Return llms.txt content
    CF->>U: Serve generated llms.txt
```

## 🚀 How It Works

### **Request Flow**

1. **User Request**: `GET https://example.com/llms.txt`
2. **Worker Intercepts**: Detects path ending in `llms.txt`
3. **URL Extraction**: Removes `llms.txt` to get base URL
4. **Service Call**: Forwards to `llm-txt-generator.moonbunny.workers.dev/api/generate`
5. **Content Generation**: AI analyzes the website and generates `llms.txt`
6. **Response**: Returns the generated content with proper headers

### **URL Transformation Examples**

| Original Request                     | Extracted Base URL           | Generated Content     |
| ------------------------------------ | ---------------------------- | --------------------- |
| `https://example.com/llms.txt`       | `https://example.com/`       | Website's llms.txt    |
| `https://blog.example.com/llms.txt`  | `https://blog.example.com/`  | Blog's llms.txt       |
| `https://example.com/about/llms.txt` | `https://example.com/about/` | About page's llms.txt |

### **Non-llms.txt Requests**

All requests that don't end in `llms.txt` are passed through normally:

| Request Type                   | Worker Action | Result                 |
| ------------------------------ | ------------- | ---------------------- |
| `https://example.com/`         | Pass through  | Normal origin response |
| `https://example.com/about`    | Pass through  | Normal origin response |
| `https://example.com/blog`     | Pass through  | Normal origin response |
| `https://example.com/api/data` | Pass through  | Normal origin response |

## ⚙️ Configuration

### **1. Deploy the Worker**

The worker is already deployed at: `https://llms-txt-interceptor.moonbunny.workers.dev`

### **2. Configure Cloudflare Zone**

To use this worker with your domain, configure it to handle only `llms.txt` requests:

#### **Option A: Using Cloudflare Dashboard**

1. Go to your Cloudflare dashboard
2. Select your domain
3. Go to **Workers & Pages** → **Triggers**
4. Add a **Route** with the pattern: `*llms.txt`
5. Select the `llms-txt-interceptor` worker

#### **Option B: Using Wrangler (CLI)**

```bash
# Configure route to handle only llms.txt requests
wrangler pages deployment tail --project-name=your-project

# Route pattern: *llms.txt -> llms-txt-interceptor
```

#### **Option C: Using Cloudflare Rules**

1. Go to **Rules** → **Transform Rules**
2. Create a **Rewrite URL** rule:
   - **When incoming requests match**: `*llms.txt`
   - **Then**: Rewrite to `https://llms-txt-interceptor.moonbunny.workers.dev$1`

### **3. Environment Variables (Optional)**

You can configure the worker by setting environment variables:

```bash
# Set the generator service URL (default: llm-txt-generator.moonbunny.workers.dev)
wrangler secret put GENERATOR_URL

# Set the AI model (default: @cf/meta/llama-3.2-3b-instruct)
wrangler secret put AI_MODEL
```

## 📋 Usage Examples

### **llms.txt Requests (Processed by Generator)**

```bash
# These requests are processed through the LLM-TXT Generator
curl https://example.com/llms.txt
curl https://example.com/path/to/llms.txt
curl https://example.com/api/llms.txt

# Worker generates content for these requests
```

### **All Other Requests (Pass Through)**

```bash
# These requests pass through normally to your origin
curl https://example.com/
curl https://example.com/about
curl https://example.com/blog
curl https://example.com/api/data

# Worker doesn't interfere with these requests
```

### **Testing the Worker**

```bash
# Test llms.txt generation
curl https://yourdomain.com/llms.txt

# Test normal requests (should pass through)
curl https://yourdomain.com/
curl https://yourdomain.com/about
```

### **Expected Response for llms.txt**

```markdown
# Example Website

## Summary

This is an example website that demonstrates various features and services.

## Key Topics

- Web development
- Cloud services
- Digital solutions

## Important Information

- Founded in 2024
- Based in San Francisco, CA
- Specializes in modern web applications

## Contact Information

- Email: contact@example.com
- Phone: +1 (555) 123-4567
- Address: 123 Main St, San Francisco, CA 94102

## Services/Products

- Web Development
- Cloud Infrastructure
- Digital Consulting

## Target Audience

Businesses and organizations looking for modern web solutions

## Call to Action

Contact us today for a free consultation on your next project.
```

## 🔧 Technical Details

### **Worker Configuration**

```typescript
// Key features of the worker
- Intercepts requests ending in 'llms.txt'
- Extracts base URL automatically
- Forwards to LLM-TXT Generator service
- Returns markdown content with proper headers
- Includes caching headers (1 hour)
- Passes through non-llms.txt requests
- Comprehensive error handling
```

### **Response Headers**

For generated llms.txt content:

```http
Content-Type: text/markdown
Cache-Control: public, max-age=3600
X-Generated-By: LLMS-TXT-Interceptor
X-Source-URL: https://example.com/
```

### **Error Handling**

The worker handles various error scenarios:

- **404**: Non-llms.txt requests (pass through)
- **500**: Generator service errors
- **502**: Network connectivity issues
- **503**: Service unavailable

## 🚀 Performance

### **Caching Strategy**

- **llms.txt content**: 1-hour cache for generated content
- **CDN Level**: Cloudflare's global edge caching
- **Browser Level**: Standard HTTP caching headers
- **Non-llms.txt**: Normal origin caching

### **Response Times**

- **llms.txt (cached)**: <50ms
- **llms.txt (new generation)**: 2-5 seconds
- **Non-llms.txt**: Origin response time
- **Error responses**: <100ms

## 🔒 Security

### **Request Handling**

- Only processes llms.txt requests
- Passes through all other requests
- No interference with existing content
- Secure forwarding to generator service

### **Circular Logic Prevention**

- **Selective processing**: Only llms.txt requests
- **Pass-through design**: Other requests go to origin
- **No infinite loops**: Clear request routing

## 📊 Monitoring

### **Logs**

The worker logs all llms.txt requests and processing:

```bash
# View worker logs
wrangler tail llms-txt-interceptor

# Example log output
🔗 Processing llms.txt request: https://example.com/llms.txt
🔗 Intercepted llms.txt request for: https://example.com/
✅ Successfully generated llms.txt for: https://example.com/

📤 Passing through non-llms.txt request: https://example.com/about
```

### **Metrics**

Monitor via Cloudflare dashboard:

- llms.txt request volume
- Generation success rates
- Response times
- Error rates
- Cache hit rates

## 🛠️ Development

### **Local Development**

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Test locally
curl http://localhost:8787/llms.txt
curl http://localhost:8787/about
```

### **Deployment**

```bash
# Deploy to Cloudflare
npm run deploy

# Deploy to staging
wrangler deploy --env staging
```

## 🔮 Future Enhancements

### **Planned Features**

- **Custom Models**: Support for different AI models
- **Advanced Caching**: Redis-based caching layer
- **Analytics**: Detailed usage tracking
- **Customization**: Configurable llms.txt templates
- **Batch Processing**: Support for multiple URLs

### **Architecture Improvements**

- **Edge Caching**: Enhanced caching strategies
- **Load Balancing**: Multiple generator service endpoints
- **Monitoring**: Advanced metrics and alerting
- **Security**: Enhanced input validation and rate limiting

## 📞 Support

For issues and questions:

- **Worker Issues**: Check Cloudflare dashboard logs
- **Configuration**: Review zone settings and routes
- **Performance**: Monitor response times and cache hit rates
- **Pass-through Issues**: Verify origin server configuration

## 📄 License

This project is licensed under the MIT License.

---

**Built with ❤️ on Cloudflare Workers**
