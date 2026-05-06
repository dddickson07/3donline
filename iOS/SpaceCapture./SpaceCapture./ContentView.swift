// ContentView.swift
// SpaceCapture — Main entry point
// This is the first screen the user sees when they open the app.

import SwiftUI

struct ContentView: View {
    // Tracks which screen we're on
    @State private var appState: AppState = .home

    var body: some View {
        switch appState {
        case .home:
            HomeView(appState: $appState)
        case .scanning:
            RoomScannerView(appState: $appState)
        case .complete(let exportURL):
            CompletionView(exportURL: exportURL, appState: $appState)
        }
    }
}

// The three screens in the app
enum AppState {
    case home
    case scanning
    case complete(URL)
}
