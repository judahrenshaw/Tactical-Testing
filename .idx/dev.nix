# To learn more about how to use Nix to configure your environment
# see: https://firebase.google.com/docs/studio/customize-workspace
{pkgs}: {
  # Which nixpkgs channel to use.
  channel = "stable-24.05"; # or "unstable"
  # Use https://search.nixos.org/packages to find packages
  packages = [
    pkgs.nodejs_20
    pkgs.firebase-tools
    # This package provides a bundle of CA certificates that are needed
    # for applications to make secure SSL/TLS connections. It is
    # essential for fixing the Firestore "transport errored" issue.
    pkgs.cacert
  ];

  # Sets environment variables in the workspace for all tools to use.
  # This ensures the CLI and SDKs connect to the correct project.
  env = {
    GOOGLE_CLOUD_PROJECT = "tactical-testing";
    GCLOUD_PROJECT = "tactical-testing"; # Alias for gcloud CLI

    # Firebase SDK configuration for the Next.js application
    NEXT_PUBLIC_FIREBASE_API_KEY = "AIzaSyB-RGejjiuBJufXjalLI5OPs3d2uCMSUJA";
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = "tactical-testing.firebaseapp.com";
    NEXT_PUBLIC_FIREBASE_PROJECT_ID = "tactical-testing";
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET = "tactical-testing.firebasestorage.app";
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID = "948426744913";
    NEXT_PUBLIC_FIREBASE_APP_ID = "1:948426744913:web:cb7b94eec33397e6b28470";
    NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID = "G-E28RFJ1CPN";
  };

  idx = {
    # Search for the extensions you want on https://open-vsx.org/ and use "publisher.id"
    extensions = [
      # "vscodevim.vim"
    ];
    workspace = {
      onCreate = {
        npm-install = "npm install";
        default.openFiles = [
          "src/app/page.tsx"
        ];
      };
      # This hook runs every time the workspace starts.
      onStart = {};
    };
    # Enable previews and customize configuration
    previews = {
      enable = true;
      previews = {
        web = {
          command = ["npm" "run" "dev" "--" "--port" "$PORT" "--hostname" "0.0.0.0"];
          manager = "web";
        };
      };
    };
  };
}
