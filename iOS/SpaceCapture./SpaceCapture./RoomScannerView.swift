// RoomScannerView.swift
// SpaceCapture — The actual room scanning screen
//
// This wraps Apple's RoomPlan API, which handles:
//   - Live camera feed
//   - Real-time room understanding
//   - Guided capture feedback (the "Face ID"-style overlay)
//   - Detecting walls, doors, windows, and furniture

import SwiftUI
import RoomPlan

struct RoomScannerView: View {
    @Binding var appState: AppState
    @StateObject private var coordinator = RoomScanCoordinator()
    @State private var showingStopConfirm = false

    var body: some View {
        ZStack(alignment: .bottom) {
            // The RoomPlan camera view — fills the whole screen
            RoomCaptureRepresentable(coordinator: coordinator)
                .ignoresSafeArea()
                .onAppear { coordinator.startSession() }
                .onDisappear { coordinator.stopSession() }

            // Overlay UI at the bottom
            VStack(spacing: 0) {
                // Status banner
                if !coordinator.statusMessage.isEmpty {
                    Text(coordinator.statusMessage)
                        .font(.subheadline)
                        .fontWeight(.medium)
                        .foregroundColor(.white)
                        .padding(.horizontal, 20)
                        .padding(.vertical, 10)
                        .background(Color.black.opacity(0.6))
                        .cornerRadius(12)
                        .padding(.bottom, 16)
                }

                // Coverage stats row
                HStack(spacing: 24) {
                    StatBadge(label: "Walls", value: "\(coordinator.wallCount)")
                    StatBadge(label: "Doors", value: "\(coordinator.doorCount)")
                    StatBadge(label: "Windows", value: "\(coordinator.windowCount)")
                    StatBadge(label: "Objects", value: "\(coordinator.objectCount)")
                }
                .padding(.horizontal, 24)
                .padding(.bottom, 20)

                // Bottom buttons
                HStack(spacing: 16) {
                    // Cancel
                    Button {
                        showingStopConfirm = true
                    } label: {
                        Text("Cancel")
                            .fontWeight(.medium)
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 16)
                            .background(Color.white.opacity(0.2))
                            .cornerRadius(14)
                    }

                    // Done
                    Button {
                        coordinator.finishSession { exportURL in
                            if let url = exportURL {
                                appState = .complete(url)
                            }
                        }
                    } label: {
                        HStack(spacing: 8) {
                            Image(systemName: "checkmark.circle.fill")
                            Text("Done")
                                .fontWeight(.semibold)
                        }
                        .foregroundColor(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 16)
                        .background(
                            coordinator.readyToFinish
                                ? LinearGradient(colors: [.green, .teal], startPoint: .leading, endPoint: .trailing)
                                : LinearGradient(colors: [.gray, .gray], startPoint: .leading, endPoint: .trailing)
                        )
                        .cornerRadius(14)
                    }
                    .disabled(!coordinator.readyToFinish)
                }
                .padding(.horizontal, 24)
                .padding(.bottom, 40)
            }
        }
        .alert("Stop Scanning?", isPresented: $showingStopConfirm) {
            Button("Keep Scanning", role: .cancel) {}
            Button("Stop", role: .destructive) {
                coordinator.cancelSession()
                appState = .home
            }
        } message: {
            Text("Your current scan will be discarded.")
        }
        // Listen for the coordinator signalling completion
        .onChange(of: coordinator.exportedURL) { url in
            if let url {
                appState = .complete(url)
            }
        }
    }
}

// MARK: - Stats badge shown during scanning
struct StatBadge: View {
    let label: String
    let value: String

    var body: some View {
        VStack(spacing: 2) {
            Text(value)
                .font(.title2)
                .fontWeight(.bold)
                .foregroundColor(.white)
            Text(label)
                .font(.caption)
                .foregroundColor(.gray)
        }
        .frame(minWidth: 60)
        .padding(.vertical, 10)
        .padding(.horizontal, 14)
        .background(Color.black.opacity(0.55))
        .cornerRadius(12)
    }
}

// MARK: - UIViewRepresentable to embed RoomPlan's camera view in SwiftUI
struct RoomCaptureRepresentable: UIViewRepresentable {
    let coordinator: RoomScanCoordinator

    func makeUIView(context: Context) -> RoomCaptureView {
        let view = RoomCaptureView(frame: .zero)
        coordinator.roomCaptureView = view
        return view
    }

    func updateUIView(_ uiView: RoomCaptureView, context: Context) {}
}

// MARK: - Coordinator — manages the RoomPlan session and surfaces state to SwiftUI
@MainActor
class RoomScanCoordinator: NSObject, ObservableObject, RoomCaptureSessionDelegate {
    var roomCaptureView: RoomCaptureView?

    // Live stats displayed during scanning
    @Published var wallCount: Int = 0
    @Published var doorCount: Int = 0
    @Published var windowCount: Int = 0
    @Published var objectCount: Int = 0
    @Published var statusMessage: String = "Point your camera at the room"
    @Published var readyToFinish: Bool = false
    @Published var exportedURL: URL? = nil

    private var captureSession: RoomCaptureSession? {
        roomCaptureView?.captureSession
    }

    private var finalRoom: CapturedRoom?
    private var onFinish: ((URL?) -> Void)?

    // Start the scanning session
    func startSession() {
        guard let session = captureSession else { return }
        session.delegate = self
        let config = RoomCaptureSession.Configuration()
        roomCaptureView?.captureSession.run(configuration: config)
        statusMessage = "Point your camera at the room"
    }

    // User pressed "Done" — process and export
    func finishSession(completion: @escaping (URL?) -> Void) {
        onFinish = completion
        roomCaptureView?.captureSession.stop()
    }

    // User cancelled
    func cancelSession() {
        roomCaptureView?.captureSession.stop()
    }

    func stopSession() {
        roomCaptureView?.captureSession.stop()
    }

    // MARK: RoomCaptureSessionDelegate

    // Called continuously as the room is being understood
    nonisolated func captureSession(
        _ session: RoomCaptureSession,
        didUpdate room: CapturedRoom
    ) {
        Task { @MainActor in
            self.wallCount    = room.walls.count
            self.doorCount    = room.doors.count
            self.windowCount  = room.windows.count
            self.objectCount  = room.objects.count

            // Mark ready when we have at least some walls detected
            self.readyToFinish = room.walls.count >= 2

            self.statusMessage = self.readyToFinish
                ? "Looking good! Scan any remaining areas, then tap Done."
                : "Keep moving — scanning walls and surfaces..."
        }
    }

    // Called when the session ends — gives us the final processed room
    nonisolated func captureSession(
        _ session: RoomCaptureSession,
        didEndWith data: CapturedRoomData,
        error: (any Error)?
    ) {
        Task { @MainActor in
            guard error == nil else {
                self.onFinish?(nil)
                return
            }

            // Run Apple's post-processing to get a clean final room model
            do {
                let processor = RoomBuilder(options: [.beautifyObjects])
                let finalRoom = try await processor.capturedRoom(from: data)
                self.finalRoom = finalRoom

                // Export as USDZ (a 3D file format that can be shared and viewed)
                let exportURL = FileManager.default.temporaryDirectory
                    .appendingPathComponent("ScannedRoom_\(Date().timeIntervalSince1970)")
                    .appendingPathExtension("usdz")

                try finalRoom.export(to: exportURL)
                self.onFinish?(exportURL)
                self.exportedURL = exportURL

            } catch {
                print("Export error: \(error)")
                self.onFinish?(nil)
            }
        }
    }
}
