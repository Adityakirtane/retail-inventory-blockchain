import React, { Component } from 'react';

class Navbar extends Component {

  render() {
    return (
      <nav className="navbar navbar-dark fixed-top flex-md-nowrap p-0 shadow modern-nav">
        <a
          className="navbar-brand col-sm-3 col-md-3 mr-0 brand-title"
          href="http://"
          target="_blank"
          rel="noopener noreferrer"
        >
          Blockmarket Studio
        </a>
        <ul className="navbar-nav px-3 account-list">
          <li className="nav-item text-nowrap d-none d-sm-none d-sm-block account-pill">
            <small className="text-white"><span id="account">{this.props.account}</span></small>
          </li>
        </ul>
      </nav>
    );
  }
}

export default Navbar;
