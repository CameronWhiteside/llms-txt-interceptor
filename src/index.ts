/**
 * LLMS.TXT Interceptor Worker
 *
 * This worker handles requests ending in llms.txt and generates the content
 * on-demand using the LLM-TXT Generator service. All other requests are
 * passed through normally.
 *
 * Usage:
 * - Deploy this worker to handle llms.txt requests on a zone
 * - llms.txt requests get processed through the generator
 * - All other requests pass through normally
 */

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		const url = new URL(request.url);
		const pathname = url.pathname;

		console.log(`🔍 Request URL: ${request.url}`);
		console.log(`🔍 Pathname: ${pathname}`);

		// Check if the request ends with llms.txt
		if (pathname.endsWith('llms.txt')) {
			console.log(`🔗 Processing llms.txt request: ${request.url}`);

			try {
				// Extract the base URL by removing llms.txt from the path
				const basePath = pathname.slice(0, -8); // Remove 'llms.txt' (8 characters)
				const baseUrl = `${url.protocol}//${url.host}${basePath}`;

				console.log(`🔗 Intercepted llms.txt request for: ${baseUrl}`);

				// Forward the request to the llm-txt-generator service
				const generatorUrl = env.GENERATOR_URL || 'https://llm-txt-generator.moonbunny.workers.dev/api/generate';
				const aiModel = env.AI_MODEL || '@cf/meta/llama-3.2-3b-instruct';

				const requestBody = {
					urls: [baseUrl],
					model: aiModel,
				};

				console.log(`🔗 Forwarding to generator: ${generatorUrl}`);
				console.log(`🔗 Request body: ${JSON.stringify(requestBody)}`);

				const response = await fetch(generatorUrl, {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
						'User-Agent': request.headers.get('User-Agent') || 'LLMS-TXT-Interceptor/1.0',
					},
					body: JSON.stringify(requestBody),
				});

				console.log(`🔍 Generator response status: ${response.status}`);
				console.log(`🔍 Generator response headers: ${JSON.stringify(Object.fromEntries(response.headers.entries()))}`);

				if (!response.ok) {
					const errorText = await response.text();
					console.error(`❌ Generator service error: ${response.status} ${response.statusText}`);
					console.error(`❌ Error response body: ${errorText}`);
					return new Response(`Failed to generate llms.txt: ${response.statusText}`, {
						status: response.status,
						headers: {
							'Content-Type': 'text/plain',
						},
					});
				}

				// Get the generated content
				const content = await response.text();
				console.log(`🔍 Generated content length: ${content.length}`);
				console.log(`🔍 Content preview: ${content.substring(0, 200)}...`);

				// Check if we got a successful markdown response
				const contentType = response.headers.get('content-type');
				console.log(`🔍 Content-Type: ${contentType}`);

				if (contentType && contentType.includes('text/markdown')) {
					console.log(`✅ Successfully generated llms.txt for: ${baseUrl}`);

					// Return the generated llms.txt content
					return new Response(content, {
						status: 200,
						headers: {
							'Content-Type': 'text/markdown',
							'Cache-Control': 'public, max-age=3600', // Cache for 1 hour
							'X-Generated-By': 'LLMS-TXT-Interceptor',
							'X-Source-URL': baseUrl,
						},
					});
				} else {
					// If it's not markdown, it might be an error response
					console.error(`❌ Unexpected response type: ${contentType}`);
					console.error(`❌ Response content: ${content}`);
					return new Response(`Failed to generate llms.txt: Unexpected response format`, {
						status: 500,
						headers: {
							'Content-Type': 'text/plain',
						},
					});
				}
			} catch (error) {
				console.error(`❌ Error processing llms.txt request:`, error);
				return new Response(`Internal Server Error: ${error instanceof Error ? error.message : 'Unknown error'}`, {
					status: 500,
					headers: {
						'Content-Type': 'text/plain',
					},
				});
			}
		}

		// For all other requests, fetch the original URL
		console.log(`🔄 Fetching original URL: ${request.url}`);

		try {
			// Create a new request to the original URL
			// We need to be careful not to create a circular reference
			const originalUrl = request.url;

			// Create headers for the outgoing request
			const modifiedHeaders = new Headers(request.headers);
			modifiedHeaders.set('X-Worker-Middleware', 'true');

			// Remove any headers that might cause issues with the fetch
			modifiedHeaders.delete('cf-connecting-ip');
			modifiedHeaders.delete('cf-ray');
			modifiedHeaders.delete('cf-visitor');

			const modifiedRequest = new Request(originalUrl, {
				method: request.method,
				headers: modifiedHeaders,
				body: request.body,
				redirect: 'follow', // Follow redirects
			});

			console.log(`🔄 Making request to: ${originalUrl}`);
			const response = await fetch(modifiedRequest);

			console.log(`✅ Original request completed with status: ${response.status}`);
			return response;
		} catch (error) {
			console.error(`❌ Error fetching original URL:`, error);
			return new Response(`Failed to fetch original content: ${error instanceof Error ? error.message : 'Unknown error'}`, {
				status: 502,
				headers: {
					'Content-Type': 'text/plain',
				},
			});
		}
	},
} satisfies ExportedHandler<Env>;
