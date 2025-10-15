import puppeteer, { Page } from 'puppeteer';
import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

// Game URL pattern to match
const GAME_URL_PATTERN = /https:\/\/www\.chess\.com\/game\/\d+/;

/**
 * Login to Chess.com using the provided credentials
 * @param page Puppeteer page instance
 * @param alias Username/alias from environment variables
 * @param password Password from environment variables
 */
async function loginToChessCom(page: Page, alias: string, password: string): Promise<void> {
  try {
    // Wait for the login form to load and enter credentials
    console.log('Entering login credentials...');
    
    // Wait for username/email input field
    await page.waitForSelector('input[name="username"], input[name="email"], input[type="email"], input[type="text"]', { timeout: 5000 });
    
    // Enter username/alias
    await page.type('input[name="username"], input[name="email"], input[type="email"], input[type="text"]', alias, { delay: 100 });
    
    // Wait for password field
    await page.waitForSelector('input[name="password"], input[type="password"]', { timeout: 5000 });
    
    // Enter password
    await page.type('input[name="password"], input[type="password"]', password, { delay: 100 });
    
    console.log('Credentials entered successfully');
    
    // Find and click the login button
    await page.waitForSelector('button[type="submit"], input[type="submit"], .submit-button, .login-button', { timeout: 5000 });
    await page.click('button[type="submit"], input[type="submit"], .submit-button, .login-button');
    
    console.log('Login form submitted successfully');
    
    // Wait for login to complete with a longer timeout and handle potential issues
    try {
      await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 20000 });
      console.log('Login completed successfully');
      console.log('You are now logged in to Chess.com');
    } catch (error) {
      console.log('Login navigation timed out, but this might be normal if additional verification is needed.');
      console.log('Please check if you need to complete CAPTCHA or two-factor authentication manually.');
    }
  } catch (error) {
    console.error('Error during login:', error);
    throw error;
  }
}

/**
 * Wait for the user to manually navigate to a game URL
 * @param page Puppeteer page instance
 */
async function waitForGameToStart(page: Page): Promise<void> {
  try {
    console.log('Waiting for user to manually start a game...');
    console.log('Please navigate to a game and the script will detect it automatically.');
    
    // Set up a listener for URL changes
    let gameStarted = false;
    
    // Check current URL to see if we're already on a game page
    const currentUrl = page.url();
    if (GAME_URL_PATTERN.test(currentUrl)) {
      console.log(`Already on a game page: ${currentUrl}`);
      return;
    }
    
    // Listen for navigation events
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) {
        const url = frame.url();
        if (GAME_URL_PATTERN.test(url)) {
          gameStarted = true;
          console.log(`Game detected! URL: ${url}`);
        }
      }
    });
    
    // Poll the URL every 2 seconds to check for game URL
    while (!gameStarted) {
      const url = page.url();
      if (GAME_URL_PATTERN.test(url)) {
        gameStarted = true;
        console.log(`Game detected! URL: ${url}`);
        break;
      }
      
      // Wait 2 seconds before checking again
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
    
    // Wait a bit for the game to fully load
    await new Promise(resolve => setTimeout(resolve, 3000));
    console.log('Game page loaded and ready for analysis.');
    
  } catch (error) {
    console.error('Error waiting for game to start:', error);
    throw error;
  }
}

async function launchBrowserAndLogin() {
  try {
    // Get credentials from environment variables
    const loginUrl = process.env.LOGIN_URL;
    const alias = process.env.ALIAS;
    const password = process.env.PASSWORD;
    
    if (!loginUrl) {
      throw new Error('LOGIN_URL not found in environment variables');
    }
    if (!alias) {
      throw new Error('ALIAS not found in environment variables');
    }
    if (!password) {
      throw new Error('PASSWORD not found in environment variables');
    }
    
    console.log(`Launching browser and opening ${loginUrl}...`);
    console.log(`Using credentials: ${alias}`);
    
    // Launch browser
    const browser = await puppeteer.launch({
      headless: false, // Set to false to see the browser window
      defaultViewport: null, // Use default viewport size
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--disable-gpu'
      ]
    });
    
    // Open a new page
    const page = await browser.newPage();
    
    // Navigate to the login URL
    await page.goto(loginUrl, { waitUntil: 'networkidle2' });
    
    console.log(`Successfully opened ${loginUrl}`);
    
    // Perform login using the dedicated login method
    await loginToChessCom(page, alias, password);
    
    // Wait for the user to manually navigate to a game
    await waitForGameToStart(page);
    
  } catch (error) {
    console.error('Error:', error);
  }
}

// Execute the function
launchBrowserAndLogin();