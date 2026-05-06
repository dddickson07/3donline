// HomeView.swift
// SpaceCapture — Home / landing screen

import SwiftUI

struct HomeView: View {
    @Binding var appState: AppState

    var body: some View {
        ZStack {
            // Dark background
            Color.black.ignoresSafeArea()

            VStack(spacing: 40) {
                Spacer()

                // App icon / logo area
                VStack(spacing: 16) {
                    Image(systemName: "cube.transparent.fill")
                        .font(.system(size: 80))
                        .foregroundStyle(
                            LinearGradient(
                                colors: [.blue, .purple],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            )
                        )

                    Text("SpaceCapture")
                        .font(.largeTitle)
                        .fontWeight(.bold)
                        .foregroundColor(.white)

                    Text("Scan any room and explore it in 3D")
                        .font(.body)
                        .foregroundColor(.gray)
                        .multilineTextAlignment(.center)
                        .padding(.horizontal, 40)
                }

                Spacer()

                // Instructions card
                VStack(alignment: .leading, spacing: 14) {
                    InstructionRow(
                        icon: "video.fill",
                        color: .blue,
                        title: "Scan your room",
                        detail: "Walk slowly around the space — we'll guide you."
                    )
                    InstructionRow(
                        icon: "checkmark.circle.fill",
                        color: .green,
                        title: "Get full coverage",
                        detail: "The app tells you when all areas are captured."
                    )
                    InstructionRow(
                        icon: "cube.fill",
                        color: .purple,
                        title: "Explore in 3D",
                        detail: "Walk through your space and place furniture."
                    )
                }
                .padding(24)
                .background(Color.white.opacity(0.08))
                .cornerRadius(20)
                .padding(.horizontal, 24)

                Spacer()

                // Start button
                Button {
                    appState = .scanning
                } label: {
                    HStack(spacing: 12) {
                        Image(systemName: "camera.fill")
                        Text("Start Scanning")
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
                    .padding(.horizontal, 24)
                }

                // Small note about LiDAR requirement
                Text("Requires iPhone/iPad Pro with LiDAR sensor")
                    .font(.caption)
                    .foregroundColor(.gray)
                    .padding(.bottom, 40)
            }
        }
    }
}

// A single row in the instructions card
struct InstructionRow: View {
    let icon: String
    let color: Color
    let title: String
    let detail: String

    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            Image(systemName: icon)
                .foregroundColor(color)
                .font(.title3)
                .frame(width: 28)

            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .fontWeight(.semibold)
                    .foregroundColor(.white)
                Text(detail)
                    .font(.subheadline)
                    .foregroundColor(.gray)
            }
        }
    }
}
