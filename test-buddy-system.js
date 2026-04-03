// Test script to verify buddy system functionality
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://eliicslqpmhiwqyfzvnm.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVsaWljc2xxcG1oaXdxeWZ6dm5tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzYxOTA1NDEsImV4cCI6MjA1MTc2NjU0MX0.y8NeflKXfnQ-5LzBHWBAGOkQgXgWYKfNNKW7K5UdByg';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testProfileCreation() {
  console.log('Testing automatic profile creation...');
  
  // Check if user_profiles table exists and has data
  const { data: profiles, error } = await supabase
    .from('user_profiles')
    .select('*');
    
  if (error) {
    console.error('Error fetching profiles:', error);
    return;
  }
  
  console.log('Current user profiles:', profiles);
  
  // Test the trigger function
  console.log('\nTesting handle_new_user function...');
  
  const { data: funcResult, error: funcError } = await supabase
    .rpc('handle_new_user');
    
  if (funcError) {
    console.error('Function error:', funcError);
  } else {
    console.log('Function test result:', funcResult);
  }
}

testProfileCreation().catch(console.error);
