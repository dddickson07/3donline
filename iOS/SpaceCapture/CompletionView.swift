// CompletionView.swift
// SpaceCapture — Shown after a successful room scan
//
// Lets the user preview and share their scanned room USDZ file.

import SwiftUI
import QuickLook

struct CompletionView: View {
    let exportURL: URL
    @Binding var appState: AppState

    @State private var previewURL: URL? = nil
    @State private var showingShareSheet = false

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            VStack(spacing: 36) {
                Spacer()

                // Success indicator
                VStack(spacing: 20) {
                    ZStack {
                        Circle()
                            .fill(
                                LinearGradient(
                                    colors: [.green.opacity(0.3), .teal.opacity(0.3)],
                                    startPoint: .topLeading,
                                    endPoint: .bottomTrailing
                                )
                            )
                            .frame(width: 120, height: 120)

                        Image(systemName: "checkmark.circle.fill")
                            .font(.system(size: 70))
                            .foregroundStyle(
                                LinearGradient(
                                    colors: [.green, .teal],
                                    startPoint: .top,
                                    endPoint: .bottom
                                )
                            )
                    }

                    Text("Room Scanned!")
                        .font(.largeTitle)
                        .fontWeight(.bold)
                        .foregroundColor(.white)

                    Text("Your room has been captured and is ready to explore.")
                        .font(.body)
                        .foregroundColor(.gray)
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, 40)
                }

                Spacer()

                // Action buttons
                VStack(spacing: 14) {
                    // Quick 3D preview using iOS's built-in QuickLook viewer
                    Button {
                        previewURL = exportURL
                    } label: {
                        HStack(spacing: 12) {
                            Image(systemName: "cube.fill")
                            Text("Preview in 3D")
                                .fontWeight(.semibold)
                        }
                        .font(.title3)
                        .foregroundColor(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 18)
                        .background(
                            LinearGradient(
                                colors: [.blue, .purple],
                                startPoint: .leading,
                                endPoint: .trailing
                            )
                        )
                        .cornerRadius(16)
                    }

                    // Share the USDZ file (can AirDrop to Mac, save to Files, etc.)
                    Button {
                        showingShareSheet = true
                    } label: {
                        HStack(spacing: 12) {
                            Image(systemName: "square.and.arrow.up")
                            Text("Share / Export")
                                .fontWeight(.medium)
                        }
                        .font(.title3)
                        .foregroundColor(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 18)
                        .background(Color.white.opacity(0.12))
                        .cornerRadius(16)
                    }

                    // Scan another room
                    Button {
                        appState = .scanning
                    } label: {
                        HStack(spacing: 10) {
                            Image(systemName: "camera.fill")
                            Text("Scan Another Room")
                                .fontWeight(.medium)
                        }
                        .font(.body)
                        .foregroundColor(.gray)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 16)
                    }
                }
                .padding(.horizontal, 24)

                // Back home
                Button {
                    appState = .home
                } label: {
                    Text("Back to Home")
                        .font(.subheadline)
                        .foregroundColor(.gray.opacity(0.6))
                }
                .padding(.bottom, 40)
            }
        }
        // iOS built-in 3D viewer — lets you rotate and inspect the USDZ
        .quickLookPreview($previewURL)
        // Share sheet — AirDrop, save to Files, send to 3DOnline, etc.
        .sheet(isPresented: $showingShareSheet) {
            ShareSheet(items: [exportURL])
        }
    }
}

// MARK: - Share sheet wrapper
struct ShareSheet: UIViewControllerRepresentable {
    let items: [Any]

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }

    func updateUIViewController(_ uiViewController: UIActivityViewController, context: Context) {}
}
