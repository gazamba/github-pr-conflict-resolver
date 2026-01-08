import { Webhooks } from "@octokit/webhooks";
import { Octokit } from "@octokit/rest";
import { createAppAuth } from "@octokit/auth-app";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";

const webhooks = new Webhooks({
  secret: process.env.GITHUB_WEBHOOK_SECRET!,
});

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

// Supabase client for API routes (using service role key)
function getSupabaseClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  );
}

// GitHub App authentication
function getOctokit(installationId: number) {
  return new Octokit({
    authStrategy: createAppAuth,
    auth: {
      appId: process.env.GITHUB_APP_ID!,
      privateKey: process.env.GITHUB_PRIVATE_KEY!.replace(/\\n/g, '\n'),
      installationId,
    },
  });
}

export async function POST(req: Request) {
  const body = await req.text();
  const signature = req.headers.get("x-hub-signature-256")!;
  const id = req.headers.get("x-github-delivery")!;
  const eventName = req.headers.get("x-github-event");

  console.log("📨 [WEBHOOK] Received webhook", {
    deliveryId: id,
    event: eventName,
    timestamp: new Date().toISOString(),
  });

  try {
    await webhooks.verifyAndReceive({
      id,
      name: eventName as any,
      signature,
      payload: body,
    });

    console.log("✅ [WEBHOOK] Successfully processed webhook", {
      deliveryId: id,
      event: eventName,
    });

    return new Response("OK", { status: 200 });
  } catch (error) {
    console.error("❌ [WEBHOOK] Webhook error:", {
      deliveryId: id,
      event: eventName,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    return new Response("Error", { status: 500 });
  }
}

// Handle pull request events
webhooks.on("pull_request.opened", async ({ payload }) => {
  console.log("🔔 [EVENT] pull_request.opened", {
    prNumber: payload.pull_request.number,
    repo: `${payload.repository.owner.login}/${payload.repository.name}`,
    title: payload.pull_request.title,
  });
  await checkForConflicts(payload);
});

webhooks.on("pull_request.synchronize", async ({ payload }) => {
  console.log("🔔 [EVENT] pull_request.synchronize", {
    prNumber: payload.pull_request.number,
    repo: `${payload.repository.owner.login}/${payload.repository.name}`,
  });
  await checkForConflicts(payload);
});

// Handle installation deleted event
webhooks.on("installation.deleted", async ({ payload }) => {
  const account = payload.installation.account;
  const accountLogin = account && ('login' in account ? account.login : account.slug);
  
  console.log("🔔 [EVENT] installation.deleted", {
    installationId: payload.installation.id,
    account: accountLogin,
  });
  
  await deleteInstallation(payload.installation.id);
});

async function deleteInstallation(installationId: number) {
  const supabase = getSupabaseClient();
  
  console.log('🗑️ [INSTALLATION] Deleting installation from database', {
    installationId,
  });

  const { error } = await supabase
    .from('installations')
    .delete()
    .eq('installation_id', installationId);

  if (error) {
    console.error('❌ [INSTALLATION] Failed to delete installation', {
      error: error.message,
      code: error.code,
      installationId,
    });
    return;
  }

  console.log('✅ [INSTALLATION] Installation deleted successfully', {
    installationId,
  });
}

async function checkForConflicts(payload: any) {
  const { pull_request, installation, repository } = payload;
  
  console.log("🔍 [CHECK] Checking PR for conflicts", {
    prNumber: pull_request.number,
    repo: `${repository.owner.login}/${repository.name}`,
    mergeable: pull_request.mergeable,
    mergeableState: pull_request.mergeable_state,
    installationId: installation.id,
  });

  // Verify installation exists in our database
  const supabase = getSupabaseClient();
  const { data: installationRecord, error: dbError } = await supabase
    .from('installations')
    .select('*')
    .eq('installation_id', installation.id)
    .single();

  if (dbError || !installationRecord) {
    console.log("⚠️ [CHECK] Installation not found in database, skipping", {
      installationId: installation.id,
      prNumber: pull_request.number,
      error: dbError?.message,
    });
    return;
  }

  console.log("✅ [CHECK] Installation verified in database", {
    installationId: installation.id,
    userId: installationRecord.user_id,
    accountLogin: installationRecord.account_login,
  });
  
  // If mergeable status is unknown, wait and check again
  if (pull_request.mergeable === null) {
    console.log("⏳ [CHECK] PR mergeable status unknown, will retry", {
      prNumber: pull_request.number,
      mergeable: pull_request.mergeable,
    });
    
    // Wait 3 seconds for GitHub to calculate mergeable status
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Fetch fresh PR data
    const octokit = getOctokit(installation.id);
    const { data: freshPR } = await octokit.pulls.get({
      owner: repository.owner.login,
      repo: repository.name,
      pull_number: pull_request.number,
    });
    
    console.log("🔄 [CHECK] Rechecked PR status", {
      prNumber: pull_request.number,
      mergeable: freshPR.mergeable,
      mergeableState: freshPR.mergeable_state,
    });
    
    // Update payload with fresh data and check again
    payload.pull_request = freshPR;
    return checkForConflicts(payload);
  }
  
  // Skip if mergeable
  if (pull_request.mergeable === true) {
    console.log("✅ [CHECK] PR is mergeable, no conflicts", {
      prNumber: pull_request.number,
    });
    return; // No conflicts
  }

  if (pull_request.mergeable === false) {
    console.log("⚠️ [CONFLICT] PR has conflicts, starting resolution", {
      prNumber: pull_request.number,
      installationId: installation.id,
      userId: installationRecord.user_id,
    });
    
    const octokit = getOctokit(installation.id);
    
    // Check if we already have a comment from a previous webhook
    console.log("🔍 [GITHUB] Checking for existing bot comment", {
      prNumber: pull_request.number,
    });

    const { data: existingComments } = await octokit.issues.listComments({
      owner: repository.owner.login,
      repo: repository.name,
      issue_number: pull_request.number,
    });

    // Find our existing comment (looks for merge conflict analysis comment)
    const botComment = existingComments.find(
      comment => comment.user?.type === 'Bot' && 
      (comment.body?.includes('Detected merge conflicts') || 
       comment.body?.includes('Merge Conflict Analysis'))
    );

    let commentId: number;
    if (botComment) {
      commentId = botComment.id;
      console.log("♻️ [GITHUB] Found existing comment, will reuse and update", { 
        prNumber: pull_request.number,
        commentId,
      });
      
      // Update the existing comment to show we're re-analyzing
      await octokit.issues.updateComment({
        owner: repository.owner.login,
        repo: repository.name,
        comment_id: commentId,
        body: "🔍 Detected merge conflicts. Re-analyzing with updated file list...",
      });
    } else {
      // Create new comment only if one doesn't exist
      const { data: initialComment } = await octokit.issues.createComment({
        owner: repository.owner.login,
        repo: repository.name,
        issue_number: pull_request.number,
        body: "🔍 Detected merge conflicts. Analyzing...",
      });
      commentId = initialComment.id;
      
      console.log("💬 [GITHUB] Posted initial comment on PR", { 
        prNumber: pull_request.number,
        commentId,
      });
    }

    // Attempt to resolve
    await resolveConflicts(octokit, payload, commentId);
  }
}

async function resolveConflicts(octokit: any, payload: any, commentId: number) {
  const { pull_request, repository } = payload;
  
  try {
    console.log("📂 [RESOLVE] Fetching PR files", {
      prNumber: pull_request.number,
      repo: `${repository.owner.login}/${repository.name}`,
    });

    // Get files with conflicts
    const { data: files } = await octokit.pulls.listFiles({
      owner: repository.owner.login,
      repo: repository.name,
      pull_number: pull_request.number,
    });

    console.log("📋 [RESOLVE] Retrieved files from PR", {
      prNumber: pull_request.number,
      fileCount: files.length,
      filenames: files.map((f: any) => f.filename),
    });

    // Limit to first 5 files to avoid token limits
    const filesToAnalyze = files.slice(0, 5);

    // Get base and head content for conflicting files
    const conflictingFiles = await Promise.all(
      filesToAnalyze.map(async (file: any) => {
        try {
          console.log("📄 [RESOLVE] Fetching file content", {
            filename: file.filename,
            baseSHA: pull_request.base.sha.substring(0, 7),
            headSHA: pull_request.head.sha.substring(0, 7),
          });

          // Get base version
          const { data: baseContent } = await octokit.repos.getContent({
            owner: repository.owner.login,
            repo: repository.name,
            path: file.filename,
            ref: pull_request.base.sha,
          });

          // Get head version
          const { data: headContent } = await octokit.repos.getContent({
            owner: repository.owner.login,
            repo: repository.name,
            path: file.filename,
            ref: pull_request.head.sha,
          });

          return {
            filename: file.filename,
            baseContent: Buffer.from(baseContent.content, 'base64').toString(),
            headContent: Buffer.from(headContent.content, 'base64').toString(),
          };
        } catch (error) {
          console.error("❌ [RESOLVE] Failed to fetch file content", {
            filename: file.filename,
            error: error instanceof Error ? error.message : String(error),
          });
          return null;
        }
      })
    );

    const validFiles = conflictingFiles.filter(f => f !== null);

    if (validFiles.length === 0) {
      console.log("⚠️ [RESOLVE] No valid files to analyze", {
        prNumber: pull_request.number,
      });
      
      await octokit.issues.createComment({
        owner: repository.owner.login,
        repo: repository.name,
        issue_number: pull_request.number,
        body: "⚠️ Unable to fetch file contents for analysis. The conflicts may require manual resolution.",
      });
      return;
    }

    console.log("✅ [RESOLVE] Successfully fetched file contents", {
      totalFiles: files.length,
      validFiles: validFiles.length,
      validFilenames: validFiles.map(f => f.filename),
    });

    // Use Claude to analyze conflicts
    console.log("🤖 [CLAUDE] Sending request to Claude AI", {
      prNumber: pull_request.number,
      model: "claude-sonnet-4-20250514",
      fileCount: validFiles.length,
      filenames: validFiles.map(f => f.filename),
    });

    const startTime = Date.now();
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4000,
      messages: [{
        role: "user",
        content: `You are helping resolve a Git merge conflict in a GitHub Pull Request.

I have ${validFiles.length} file(s) with potential conflicts.

${validFiles.map(f => `
**File: ${f.filename}**

Base version (target branch):
\`\`\`
${f.baseContent.slice(0, 50000)}${f.baseContent.length > 50000 ? '\n... (truncated - file too large)' : ''}
\`\`\`

Head version (PR branch):
\`\`\`
${f.headContent.slice(0, 50000)}${f.headContent.length > 50000 ? '\n... (truncated - file too large)' : ''}
\`\`\`
`).join('\n---\n')}

Analyze these conflicts and provide:
1. Whether they can be safely auto-resolved
2. The type of conflict (non-overlapping changes, simple edits, complex logic conflicts, etc.)
3. Clear recommendations for resolution

Format your response as a clear, helpful comment for the PR author.`
      }]
    });
    const duration = Date.now() - startTime;

    const response = message.content[0].type === 'text' ? message.content[0].text : '';
    
    console.log("✅ [CLAUDE] Received response from Claude AI", {
      prNumber: pull_request.number,
      durationMs: duration,
      inputTokens: message.usage.input_tokens,
      outputTokens: message.usage.output_tokens,
      responseLength: response.length,
    });

    // Update comment with analysis
    console.log("💬 [GITHUB] Updating comment with conflict analysis", {
      prNumber: pull_request.number,
      commentId: commentId,
    });

    await octokit.issues.updateComment({
      owner: repository.owner.login,
      repo: repository.name,
      comment_id: commentId,
      body: `## 🤖 Merge Conflict Analysis\n\n${response}\n\n---\n*Analyzed by [PR Conflict Resolver](${process.env.NEXT_PUBLIC_APP_URL || 'https://your-app.vercel.app'})*`,
    });

    console.log("✅ [RESOLVE] Successfully updated comment with analysis", {
      prNumber: pull_request.number,
      commentId: commentId,
    });

  } catch (error) {
    console.error("❌ [RESOLVE] Error resolving conflicts", {
      prNumber: pull_request.number,
      repo: `${repository.owner.login}/${repository.name}`,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    
    try {
      await octokit.issues.updateComment({
        owner: repository.owner.login,
        repo: repository.name,
        comment_id: commentId,
        body: "❌ Failed to analyze conflicts. Please resolve manually.\n\nIf this issue persists, please contact support.",
      });
      
      console.log("💬 [GITHUB] Updated comment with error message", {
        prNumber: pull_request.number,
        commentId: commentId,
      });
    } catch (commentError) {
      console.error("❌ [GITHUB] Failed to update error comment", {
        prNumber: pull_request.number,
        commentId: commentId,
        error: commentError instanceof Error ? commentError.message : String(commentError),
      });
    }
  }
}